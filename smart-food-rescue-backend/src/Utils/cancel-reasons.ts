import { CancelReasonCodeEnum } from "./enums/cancel-reason.enum";

// سبب الإلغاء نص حر (3-300 حرف) من المتبرع أو الجمعية، فبنرتبه على فئات
// معروفة عشان لوحة الإدارة تعرض كود ثابت والفرونت يترجمه.

// توحيد الشكل: حروف صغيرة، من غير تشكيل، والألف والياء والتاء المربوطة
// في شكل واحد عشان الكلمات العربية تتقري بنفس الشكل
export const normalizeReason = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// الترتيب مهم: الأخطر والأوضح الأول، والعام (المتبرع مش قادر) في الآخر
const RULES: Array<{ code: CancelReasonCodeEnum; patterns: RegExp[] }> = [
  {
    code: CancelReasonCodeEnum.CharitySelected,
    patterns: [
      /another charity|other charity|charity was selected|charity selected/,
      /جمعيه تانيه|جمعيه اخري|جمعيه تانية|تم اختيار جمعيه/,
    ],
  },
  {
    code: CancelReasonCodeEnum.DuplicateRequest,
    patterns: [/duplicate|مكرر|طلب مكرر|اتعمل مرتين/],
  },
  {
    code: CancelReasonCodeEnum.FoodNoLongerSafe,
    patterns: [
      /not safe|no longer safe|unsafe|spoiled|spoilt|expired|went bad|rotten|mouldy|moldy|damaged|contaminated/,
      /بايت|بايط|تلف|فسد|عطن|مش صالح|غير صالح|انتهت صلاحيته|مش سليم/,
    ],
  },
  {
    code: CancelReasonCodeEnum.CharityCouldNotCollect,
    patterns: [
      /no transport|no vehicle|vehicle|driver|truck|could not collect|couldn t collect|cannot collect|can t collect|unable to collect|no capacity/,
      /مفيش عربيه|مفيش مواصلات|مواصلات|عربيه|سواق|سائق|مقدرتش استلم|مش قادر استلم|مش قادره استلم|مش هنقدر نستلم|مفيش سعه/,
    ],
  },
  {
    code: CancelReasonCodeEnum.PickupTimeMismatch,
    patterns: [
      /time|schedule|late|earlier|too soon|shift|closing|timing/,
      /ميعاد|موعد|وقت|متاخر|بدري|الشيفت|الدوام|قبل ما|بعد ما/,
    ],
  },
  {
    code: CancelReasonCodeEnum.NoLongerNeeded,
    patterns: [
      /no longer needed|not needed|already received|already have|not hungry/,
      /مش محتاج|مش محتاجه|مش لازم|حصلنا|اتبرعنا|استلمنا حاجه تانيه|مش في حاجه/,
    ],
  },
  {
    code: CancelReasonCodeEnum.DonorCouldNotKeep,
    patterns: [
      /donor|could not keep|couldn t keep|cannot keep|closed|no longer available|leftover|overproduced/,
      /مش هقدر احتفظ|مش قادر|مقدرش|مش هينفع|قافل|مفتوح|مش موجود|مش متاح/,
    ],
  },
];

export const classifyCancelReason = (reason: string): CancelReasonCodeEnum => {
  const text = normalizeReason(reason);
  if (!text) return CancelReasonCodeEnum.Other;

  for (const rule of RULES) {
    if (rule.patterns.some((pattern) => pattern.test(text))) return rule.code;
  }

  return CancelReasonCodeEnum.Other;
};

export interface IRawCancelReason {
  _id: string;
  count: number;
}

export interface ICancelReasonSummary {
  code: CancelReasonCodeEnum;
  count: number;
  // أكتر نص حر اتكرر جوه الفئة (متقطع لو طويل)
  reason: string;
  // للنص الحر بس: عينة من كلام المستخدم زي ما هو
  sample?: string;
}

const SAMPLE_LENGTH = 120;

const cut = (text: string): string =>
  text.length > SAMPLE_LENGTH ? `${text.slice(0, SAMPLE_LENGTH - 1)}…` : text;

// بترتب النصوص الحرة على أكواد وتجمع العدادات، وبترجع أعلى الفئات
export const summarizeCancelReasons = (
  rows: IRawCancelReason[],
  limit = 5,
): ICancelReasonSummary[] => {
  const totals = new Map<
    CancelReasonCodeEnum,
    { count: number; texts: Map<string, number> }
  >();

  for (const row of rows) {
    const text = (row._id ?? "").trim();
    if (!text || !Number.isFinite(row.count) || row.count <= 0) continue;

    const code = classifyCancelReason(text);
    const entry = totals.get(code) ?? { count: 0, texts: new Map() };

    entry.count += row.count;
    entry.texts.set(text, (entry.texts.get(text) ?? 0) + row.count);
    totals.set(code, entry);
  }

  return [...totals.entries()]
    .map(([code, entry]) => {
      const top = [...entry.texts.entries()].sort((a, b) => b[1] - a[1])[0];
      const topText = cut(top?.[0] ?? "");

      return {
        code,
        count: entry.count,
        reason: topText,
        ...(code === CancelReasonCodeEnum.Other ? { sample: topText } : {}),
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};
