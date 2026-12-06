import { Request, Response } from "express";
import { IRecommendationDTO } from "./ai.dto";
import { NotFoundExceptions } from "../../Utils/response/error.response";
import { DonationModel } from "../../DB/Models/donation.model";
import { UserModel } from "../../DB/Models/user.model";
import { RoleEnum } from "../../Utils/enums/user.enum";
import { DonationStatusEnum } from "../../Utils/enums/donation.enum";
import { askGemini, isGeminiConfigured } from "../../Utils/ai/gemini";
import {
  IRankedItem,
  rankCharities,
  rankDonations,
} from "../../Utils/ai/rules";

interface IAiItem {
  id: string;
  score: number;
  reason: string;
}

// بنستخرج JSON من رد الموديل حتى لو رجع داخل code fence
const parseAiResponse = (raw: string): IAiItem[] => {
  try {
    const cleaned = raw
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const data = JSON.parse(cleaned) as { recommendations?: IAiItem[] };

    if (!Array.isArray(data.recommendations)) return [];

    return data.recommendations
      .filter((item) => typeof item?.id === "string")
      .map((item) => ({
        id: item.id,
        score: Number(item.score) || 0,
        reason: typeof item.reason === "string" ? item.reason : "",
      }));
  } catch {
    return [];
  }
};

const mergeWithBaseline = ({
  aiItems,
  baseline,
}: {
  aiItems: IAiItem[];
  baseline: IRankedItem[];
}): IRankedItem[] => {
  const byId = new Map(baseline.map((item) => [item.id, item]));
  const merged: IRankedItem[] = [];

  for (const item of aiItems) {
    const base = byId.get(item.id);
    if (!base) continue;

    merged.push({
      ...base,
      score: Math.max(0, Math.min(100, Math.round(item.score))),
      reason: item.reason.slice(0, 200) || base.reason,
    });
  }

  return merged.sort((a, b) => b.score - a.score);
};

class AiService {
  constructor() {}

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

    const charities = await UserModel.find({
      role: RoleEnum.Charity,
      blockedAt: { $exists: false },
    })
      .select("firstName lastName organizationName location capacityKg address")
      .lean();

    const baseline = rankCharities({ donation, charities });

    let source: "rules" | "gemini" = "rules";
    let items = baseline;

    if (isGeminiConfigured() && baseline.length > 0) {
      const prompt = [
        "You are helping a food donation platform match a donor with charities.",
        "Rank the best charities for this donation. Use only the ids given.",
        "Prefer short distance, enough capacity, and urgent expiry.",
        'Answer with JSON only: {"recommendations":[{"id":"<id>","score":0-100,"reason":"max 15 words"}]}',
        `Donation: ${JSON.stringify({
          title: donation.title,
          quantityKg: donation.quantityKg,
          category: donation.category,
          expiresAt: donation.expiresAt,
          location: donation.location,
        })}`,
        `Charities: ${JSON.stringify(
          baseline.map((item) => ({
            id: item.id,
            name: item.name,
            distanceKm: item.distanceKm,
          })),
        )}`,
      ].join("\n");

      const raw = await askGemini(prompt);
      const parsed = raw ? parseAiResponse(raw) : [];

      if (parsed.length > 0) {
        source = "gemini";
        items = mergeWithBaseline({ aiItems: parsed, baseline });
      }
    }

    return res.status(200).json({
      status: "success",
      message: "Recommendations Retrieved Successfully",
      data: { source, items, baseline },
    });
  };

  // الجمعية: ترشيح تبرعات متاحة
  recommendDonations = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const donations = await DonationModel.find({
      status: DonationStatusEnum.Available,
      freezedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    })
      .populate("createdBy", "firstName lastName organizationName address")
      .sort({ expiresAt: 1 })
      .limit(50)
      .lean();

    const baseline = rankDonations({
      charity: req.user!,
      donations,
    });

    let source: "rules" | "gemini" = "rules";
    let items = baseline;

    if (isGeminiConfigured() && baseline.length > 0) {
      const prompt = [
        "You are helping a charity pick the best available food donations.",
        "Rank them for this charity. Use only the ids given.",
        "Prefer short distance, urgent expiry, and quantities that fit capacity.",
        'Answer with JSON only: {"recommendations":[{"id":"<id>","score":0-100,"reason":"max 15 words"}]}',
        `Charity: ${JSON.stringify({
          name: req.user!.organizationName ?? req.user!.firstName,
          capacityKg: req.user!.capacityKg,
          location: req.user!.location,
        })}`,
        `Donations: ${JSON.stringify(
          baseline.map((item) => ({
            id: item.id,
            name: item.name,
            distanceKm: item.distanceKm,
          })),
        )}`,
      ].join("\n");

      const raw = await askGemini(prompt);
      const parsed = raw ? parseAiResponse(raw) : [];

      if (parsed.length > 0) {
        source = "gemini";
        items = mergeWithBaseline({ aiItems: parsed, baseline });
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
      data: { source, items: enriched, baseline },
    });
  };
}
export default new AiService();
