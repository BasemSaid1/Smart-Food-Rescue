import { Request, Response } from "express";
import { IClassifyDTO, IRecommendationDTO } from "./ai.dto";
import {
  BadRequestsExceptions,
  ForbiddenExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { DonationModel } from "../../DB/Models/donation.model";
import { UserModel } from "../../DB/Models/user.model";
import { RoleEnum, VerificationStatusEnum } from "../../Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
} from "../../Utils/enums/donation.enum";
import { askGemini, isGeminiConfigured } from "../../Utils/ai/gemini";
import {
  IRankedItem,
  IRejectedItem,
  rankCharities,
  rankDonations,
} from "../../Utils/ai/rules";
import {
  hoursLeftFromNow,
  SAFETY_LIMIT_NOTE,
} from "../../Utils/constants/safety";
import {
  findCharityCandidates,
  findDonationCandidates,
} from "../../Utils/geo/nearby";
import { takeGeminiBudget } from "../../Utils/ai/budget";
import { CharityNeedModel } from "../../DB/Models/charity-need.model";
import {
  charityHistory,
  donorHistory,
  IHistoryStats,
  weeklyDeliveredKg,
} from "../../Utils/ai/history";
import { INeedProfile } from "../../Utils/ai/need";

const CATEGORY_VALUES = Object.values(FoodCategoryEnum);

interface IClassification {
  category: FoodCategoryEnum | null;
  tags: string[];
  source: "gemini" | "unavailable";
}

interface IAiReasons {
  reasons: Map<string, string>;
  classification: IClassification;
}

const CATEGORY_LIST = CATEGORY_VALUES.join(" | ");

// بنستخرج JSON من رد الموديل حتى لو رجع داخل code fence
const parseJson = <T>(raw: string): T | null => {
  try {
    const cleaned = raw
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
};

const normaliseCategory = (value: unknown): FoodCategoryEnum | null => {
  if (typeof value !== "string") return null;
  const match = CATEGORY_VALUES.find(
    (category) => category.toLowerCase() === value.trim().toLowerCase(),
  );
  return match ?? null;
};

const normaliseTags = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const tags = value
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim().toLowerCase().slice(0, 30))
    .filter((tag) => tag.length > 1);

  return [...new Set(tags)].slice(0, 6);
};

// الذكاء الاصطناعي بيقرأ الوصف الحر ويرجع التصنيف والوسوم.
// لو مفيش مفتاح أو حصل خطأ، بيرجع null والتبرع بيفضل بتصنيف المتبرع نفسه.
const classifyDescription = async ({
  title,
  description,
}: {
  title?: string;
  description: string;
}): Promise<IClassification> => {
  if (!isGeminiConfigured()) {
    return { category: null, tags: [], source: "unavailable" };
  }

  const prompt = [
    "You label surplus food donations for a food rescue platform.",
    `Read the free text and answer with JSON only: {"category":"<one of ${CATEGORY_LIST}>","tags":["max 6 short tags"]}`,
    "tags describe the food itself (for example rice, chicken, bread, tomatoes), not the donor.",
    "If the text does not make the category clear, use Other.",
    `Title: ${title ?? ""}`,
    `Description: ${description}`,
  ].join("\n");

  const raw = await askGemini(prompt);
  if (!raw) return { category: null, tags: [], source: "unavailable" };

  const parsed = parseJson<{ category?: unknown; tags?: unknown }>(raw);
  if (!parsed) return { category: null, tags: [], source: "unavailable" };

  return {
    category: normaliseCategory(parsed.category),
    tags: normaliseTags(parsed.tags),
    source: "gemini",
  };
};

const parseReasons = (raw: string | null): Map<string, string> => {
  const reasons = new Map<string, string>();
  if (!raw) return reasons;

  const parsed = parseJson<{
    category?: unknown;
    tags?: unknown;
    reasons?: Array<{ id?: unknown; reason?: unknown }>;
  }>(raw);

  if (!parsed || !Array.isArray(parsed.reasons)) return reasons;

  for (const item of parsed.reasons) {
    if (typeof item?.id !== "string") continue;
    if (typeof item.reason !== "string") continue;
    reasons.set(item.id, item.reason.slice(0, 220));
  }

  return reasons;
};

// القواعد بتحكم: الترتيب والدرجة من rules.ts، والذكاء الاصطناعي بيضيف
// سبب مكتوب + تصنيف التبرع. مابيشيلش ولا بيضيف مرشح.
const applyAiReasons = ({
  ranked,
  reasons,
}: {
  ranked: IRankedItem[];
  reasons: Map<string, string>;
}): IRankedItem[] =>
  ranked.map((item) => {
    const written = reasons.get(item.id);
    return written ? { ...item, reason: written } : item;
  });

class AiService {
  constructor() {}

  // المتبرع: تصنيف وصف التبرع قبل النشر
  classifyDonation = async (req: Request, res: Response): Promise<Response> => {
    const { title, description }: IClassifyDTO = req.body;

    // نفس ميزانية الساعة لكل مستخدم المستخدمة في الترشيحات
    if (
      !isGeminiConfigured() ||
      !(await takeGeminiBudget(req.user!._id.toString()))
    ) {
      return res.status(200).json({
        status: "success",
        message:
          "Gemini is not configured or the hourly limit is reached, keep your own category",
        data: {
          source: "unavailable",
          category: null,
          tags: [],
          note: SAFETY_LIMIT_NOTE,
        },
      });
    }

    const result = await classifyDescription({
      ...(title !== undefined && { title }),
      description,
    });

    return res.status(200).json({
      status: "success",
      message:
        result.source === "gemini"
          ? "Description Classified Successfully"
          : "Gemini did not answer, keep your own category",
      data: {
        source: result.source,
        category: result.category,
        tags: result.tags,
        note: SAFETY_LIMIT_NOTE,
      },
    });
  };

  // المتبرع: ترشيح جمعيات لتبرع معين
  recommendCharities = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const { donationId }: IRecommendationDTO = req.body;

    const donation = await DonationModel.findOne({
      _id: donationId,
      createdBy: req.user!._id,
    }).lean();

    if (!donation) throw new NotFoundExceptions("Donation Not Found");

    // أقرب 100 جمعية بتقبل النوع ده، بدل ما نحمّل كل الجمعيات الموثقة.
    // وبنضيف عينة صغيرة من اللي مش بتقبل النوع عشان السبب يفضل ظاهر للمتبرع
    const [charities, categoryMismatch] = await Promise.all([
      findCharityCandidates({
        near: donation.location,
        category: donation.category,
        limit: 100,
      }),
      findCharityCandidates({
        near: donation.location,
        excludeCategory: donation.category,
        limit: 25,
      }),
    ]);

    const allCharities = [...charities, ...categoryMismatch];
    const charityIds = allCharities.map((charity) => charity._id);

    // احتياج كل جمعية + الكيلو اللي استلمته الأسبوع ده + سجل الالتزام،
    // عشان المطابقة تبقى قابلة للتفسير مش مسافة بس
    const [needs, weeklyKg, stats] = await Promise.all([
      CharityNeedModel.find({
        charityId: { $in: charityIds },
        isActive: true,
      }).lean(),
      weeklyDeliveredKg(charityIds),
      charityHistory(charityIds),
    ]);

    const needById = new Map<string, INeedProfile>(
      needs.map((need) => [need.charityId.toString(), need]),
    );

    const withFactors = allCharities.map((charity) => {
      const id = charity._id.toString();
      const need = needById.get(id);

      return {
        ...charity,
        ...(need && { need }),
        weeklyDeliveredKg: weeklyKg.get(id) ?? 0,
        ...(stats.get(id) && { stats: stats.get(id) as IHistoryStats }),
      };
    });

    const { ranked: baseline, rejected } = rankCharities({
      donation,
      charities: withFactors,
    });

    let source: "rules" | "gemini" = "rules";
    let items = baseline;
    let classification: IClassification = {
      category: null,
      tags: [],
      source: "unavailable",
    };

    if (
      isGeminiConfigured() &&
      baseline.length > 0 &&
      (await takeGeminiBudget(req.user!._id.toString()))
    ) {
      const hoursLeft = hoursLeftFromNow(donation.expiresAt);

      const prompt = [
        "You help a food donation platform explain matches. The rule engine already ranked the candidates; do not change the ranking and do not drop anyone.",
        `Answer with JSON only: {"category":"<one of ${CATEGORY_LIST}>","tags":["max 6 tags"],"reasons":[{"id":"<candidate id>","reason":"max 15 words"}]}`,
        "category and tags come from the donation description.",
        "Every reason must use the real factors given: distance, capacity, remaining time, accepted categories, eligibility.",
        `Donation: ${JSON.stringify({
          title: donation.title,
          description: donation.description ?? "",
          category: donation.category,
          quantityKg: donation.quantityKg,
          storageType: donation.storageType,
          preparedAt: donation.preparedAt,
          expiresAt: donation.expiresAt,
          hoursLeft,
          tags: donation.tags ?? [],
        })}`,
        `Candidates: ${JSON.stringify(
          baseline.map((item) => ({
            id: item.id,
            name: item.name,
            distanceKm: item.distanceKm,
            capacityKg:
              charities.find((charity) => charity._id.toString() === item.id)
                ?.capacityKg ?? null,
            acceptedCategories:
              charities.find((charity) => charity._id.toString() === item.id)
                ?.acceptedCategories ?? [],
            quantityKg: donation.quantityKg,
            hoursLeft,
            eligible: item.eligibility,
            rulesScore: item.score,
            rulesBreakdown: item.breakdown,
            needProfile: needById.get(item.id) ?? null,
            reliabilityStats: stats.get(item.id) ?? null,
          })),
        )}`,
      ].join("\n");

      const raw = await askGemini(prompt);
      const reasons = parseReasons(raw);
      const parsed = raw
        ? parseJson<{ category?: unknown; tags?: unknown }>(raw)
        : null;

      if (parsed) {
        classification = {
          category: normaliseCategory(parsed.category),
          tags: normaliseTags(parsed.tags),
          source: "gemini",
        };
      }

      if (reasons.size > 0) {
        source = "gemini";
        items = applyAiReasons({ ranked: baseline, reasons });
      }
    }

    return res.status(200).json({
      status: "success",
      message: "Recommendations Retrieved Successfully",
      data: {
        source,
        items,
        baseline,
        rejected,
        donationCategory: classification,
        safetyNote: SAFETY_LIMIT_NOTE,
      },
    });
  };

  // الجمعية: ترشيح تبرعات متاحة
  recommendDonations = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    if (req.user!.verificationStatus !== VerificationStatusEnum.Approved) {
      throw new ForbiddenExceptions(
        "Your charity account is waiting for admin approval",
      );
    }

    // من غير موقع للجمعية مفيش مسافة تتحسب، والترتيب كله بيتوقف على المسافة،
    // فبنقولها صريح بدل ما نرجع قايمة فاضية من غير سبب
    const charityLocation = req.user!.location;

    const hasLocation =
      charityLocation !== undefined &&
      Number.isFinite(charityLocation.lat) &&
      Number.isFinite(charityLocation.lng);

    if (!hasLocation) {
      return res.status(200).json({
        status: "success",
        message:
          "Add your charity location first, the picks are ranked by distance from it",
        data: {
          source: "rules",
          items: [],
          baseline: [],
          rejected: [],
          needsLocation: true,
          safetyNote: SAFETY_LIMIT_NOTE,
        },
      });
    }

    // أقرب 50 تبرع بفهرس 2dsphere و $geoNear، بعدين القواعد بترتبهم
    const donations = await findDonationCandidates({
      near: req.user!.location ?? undefined,
      limit: 50,
    });

    const charityId = req.user!._id;

    const [need, weeklyKg, donorStats] = await Promise.all([
      CharityNeedModel.findOne({ charityId, isActive: true }).lean(),
      weeklyDeliveredKg([charityId]),
      donorHistory(donations.map((donation) => donation.createdBy)),
    ]);

    const withFactors = donations.map((donation) => {
      const stats = donorStats.get(donation.createdBy.toString());
      return {
        ...donation,
        ...(stats && { donorStats: stats }),
      };
    });

    const { ranked: baseline, rejected } = rankDonations({
      charity: {
        ...req.user!,
        ...(need && { need }),
        weeklyDeliveredKg: weeklyKg.get(charityId.toString()) ?? 0,
      },
      donations: withFactors,
    });

    let source: "rules" | "gemini" = "rules";
    let items = baseline;

    if (
      isGeminiConfigured() &&
      baseline.length > 0 &&
      (await takeGeminiBudget(req.user!._id.toString()))
    ) {
      const prompt = [
        "You help a charity choose food donations. The rule engine already ranked them; do not change the ranking and do not drop anyone.",
        `Answer with JSON only: {"reasons":[{"id":"<donation id>","reason":"max 15 words"}]}`,
        "Every reason must use the real factors given: distance, quantity, remaining time, storage type, accepted categories, eligibility.",
        `Charity: ${JSON.stringify({
          name: req.user!.organizationName ?? req.user!.firstName,
          capacityKg: req.user!.capacityKg ?? null,
          acceptedCategories: req.user!.acceptedCategories ?? [],
          location: req.user!.location ?? null,
        })}`,
        `Donations: ${JSON.stringify(
          baseline.map((item) => {
            const donation = donations.find(
              (candidate) => candidate._id.toString() === item.id,
            );
            return {
              id: item.id,
              name: item.name,
              category: donation?.category ?? null,
              quantityKg: donation?.quantityKg ?? null,
              storageType: donation?.storageType ?? null,
              preparedAt: donation?.preparedAt ?? null,
              expiresAt: donation?.expiresAt ?? null,
              distanceKm: item.distanceKm,
              eligible: item.eligibility,
              rulesScore: item.score,
              rulesBreakdown: item.breakdown,
            };
          }),
        )}`,
      ].join("\n");

      const raw = await askGemini(prompt);
      const reasons = parseReasons(raw);

      if (reasons.size > 0) {
        source = "gemini";
        items = applyAiReasons({ ranked: baseline, reasons });
      }
    }

    const byId = new Map(donations.map((item) => [item._id.toString(), item]));

    const enriched = items.map((item) => ({
      ...item,
      donation: byId.get(item.id) ?? null,
    }));

    return res.status(200).json({
      status: "success",
      message: "Recommendations Retrieved Successfully",
      data: {
        source,
        items: enriched,
        baseline,
        rejected,
        needsLocation: false,
        safetyNote: SAFETY_LIMIT_NOTE,
      },
    });
  };
}
export default new AiService();
