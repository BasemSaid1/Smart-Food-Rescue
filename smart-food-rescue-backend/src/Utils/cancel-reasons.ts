import { CancelReasonCodeEnum } from "./enums/cancel-reason.enum";

// سبب الإلغاء نص حر (3-300 حرف) من المتبرع أو الجمعية، فبنرتبه على فئات
// معروفة عشان لوحة الإدارة تعرض كود ثابت والفرونت يترجمه.

// الحد الأقصى للنص المخزن (نفس حد الـ validation) وللعرض في لوحة الإدارة
export const MAX_REASON_LENGTH = 300;
export const MAX_DISPLAY_LENGTH = 120;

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

// نمط إنجليزي بحدود كلمة: "late" ما تتقريش جوه "chocolate"، و"time" ما
// تتقريش جوه "sometimes". الكلمات اللي مش محددة (زي "closed" لوحدها أو
// "time" لوحدها) مش موجودة هنا خالص، لأنها كانت بتصنّف غلط.
const words = (...parts: string[]): RegExp =>
  new RegExp(`\\b(?:${parts.join("|")})\\b`);

// الترتيب مش مهم للتصنيف نفسه: لو النص طابق أكتر من كود بنرجّع OTHER
// بدل ما نخمّن. كل نمط هنا لازم يقول حاجة محددة عن السبب أو عن الطرف.
const RULES: Array<{ code: CancelReasonCodeEnum; patterns: RegExp[] }> = [
  {
    code: CancelReasonCodeEnum.CharitySelected,
    patterns: [
      words(
        "another charity",
        "other charity",
        "different charity",
        "charity was selected",
        "charity selected",
        "charity was chosen",
        "chose another charity",
      ),
      /جمعيه تانيه|جمعيه اخري|تم اختيار جمعيه|اختارنا جمعيه تانيه/,
    ],
  },
  {
    code: CancelReasonCodeEnum.DuplicateRequest,
    patterns: [
      words("duplicate", "duplicated", "double request", "double order"),
      /مكرر|اتعمل مرتين|بعتنا مرتين/,
    ],
  },
  {
    code: CancelReasonCodeEnum.FoodNoLongerSafe,
    patterns: [
      words(
        "not safe",
        "no longer safe",
        "unsafe",
        "spoiled",
        "spoilt",
        "expired",
        "went bad",
        "gone bad",
        "rotten",
        "mouldy",
        "moldy",
        "contaminated",
        "damaged",
        "off food",
      ),
      /بايت|بايط|اتلف|تلف|فسد|عطن|مش صالح|غير صالح|انتهت صلاحيته|مش سليم/,
    ],
  },
  {
    code: CancelReasonCodeEnum.CharityCouldNotCollect,
    patterns: [
      words(
        "no transport",
        "no vehicle",
        "no truck",
        "no driver",
        "could not collect",
        "couldn t collect",
        "cannot collect",
        "can t collect",
        "unable to collect",
        "could not pick up",
        "couldn t pick up",
        "cannot pick up",
        "can t pick up",
        "no capacity",
        "no one to collect",
        "no one to pick up",
      ),
      /مفيش عربيه|مفيش مواصلات|مواصلات|عربيه|سواق|سائق|مقدرتش استلم|مش قادر استلم|مش قادره استلم|مش هنقدر نستلم|مفيش سعه|مفيش حد يستلم|مش هنعرف نستلم/,
    ],
  },
  {
    code: CancelReasonCodeEnum.PickupTimeMismatch,
    patterns: [
      words(
        "pickup time",
        "pick up time",
        "scheduled time",
        "time mismatch",
        "time window",
        "too late",
        "too early",
        "too soon",
        "different time",
        "outside the window",
        "outside the pickup window",
        "closing time",
        "no time",
        "shift",
      ),
      /ميعاد|موعد|وقت|متاخر|متأخر|بدري|الشيفت|الدوام|بره الوقت|مش في الوقت/,
    ],
  },
  {
    code: CancelReasonCodeEnum.NoLongerNeeded,
    patterns: [
      words(
        "no longer needed",
        "not needed",
        "already received",
        "already have",
        "already got",
        "not hungry",
        "have enough",
        "enough food",
      ),
      /مش محتاج|مش محتاجه|مش محتاجين|مش لازم|حصلنا|اتبرعنا|استلمنا حاجه تانيه|مش في حاجه|مش هنحتاج/,
    ],
  },
  {
    code: CancelReasonCodeEnum.DonorCouldNotKeep,
    patterns: [
      words(
        "donor could not keep",
        "could not keep",
        "couldn t keep",
        "cannot keep",
        "can t keep",
        "shop closed",
        "store closed",
        "restaurant closed",
        "kitchen closed",
        "shop was closed",
        "store was closed",
        "restaurant was closed",
        "kitchen was closed",
        "shop is closed",
        "store is closed",
        "restaurant is closed",
        "kitchen is closed",
        "closed early",
        "closed today",
        "leftover",
        "left over",
        "overproduced",
        "over produced",
      ),
      /مش هقدر احتفظ|مش قادر احتفظ|مقدرش احتفظ|قافل|مقفول/,
    ],
  },
];

export interface ICancelReasonMatch {
  code: CancelReasonCodeEnum;
  // الأكواد اللي النص طابقها. أكتر من واحد = النص غامض أو فيه سببين
  codes: CancelReasonCodeEnum[];
}

// بترجّع كل الأكواد اللي النص بيطابقها، عشان التصنيف يقدر يميّز الغامض
export const matchCancelReasons = (reason: string): ICancelReasonMatch => {
  const text = normalizeReason(reason);

  if (!text) return { code: CancelReasonCodeEnum.Other, codes: [] };

  const codes = RULES.filter((rule) =>
    rule.patterns.some((pattern) => pattern.test(text)),
  ).map((rule) => rule.code);

  // سبب واحد واضح: نرجّعه. مفيش سبب، أو أكتر من سبب متعارض: OTHER
  return codes.length === 1
    ? { code: codes[0] as CancelReasonCodeEnum, codes }
    : { code: CancelReasonCodeEnum.Other, codes };
};

export const classifyCancelReason = (reason: string): CancelReasonCodeEnum =>
  matchCancelReasons(reason).code;

// حماية خصوصية النص الحر: النص ده بيتكتب من مستخدم، فممكن يكون فيه إيميل
// أو رقم تليفون أو رقم طويل. لوحة الإدارة بتعرضه، فبنشيل البيانات الشخصية
// قبل العرض وبنسيب باقي الكلام زي ما هو عشان يفضل مفيد للإدارة.
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
// أرقام متصلة طويلة (تليفون أو رقم قومي أو ID)
const CONTIGUOUS_DIGITS = /\d{8,}/g;
// رقم متقطع بمسافات أو شرطات أو أقواس، زي +20 100 123 4567
const GROUPED_DIGITS = /\+?\d(?:[\s().-]?\d){6,}/g;

const digitCount = (text: string): number => (text.match(/\d/g) ?? []).length;

export const sanitizeFreeText = (text: unknown): string => {
  if (typeof text !== "string") return "";

  const cleaned = text
    // محارف تحكم أو اتجاه مخفية
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E]/g, " ")
    .replace(EMAIL_PATTERN, "[email]")
    .replace(CONTIGUOUS_DIGITS, "[phone]")
    .replace(GROUPED_DIGITS, (match) =>
      // التواريخ (2026-12-10 = 8 أرقام) بتفضل زي ما هي، والتليفون بيتشال
      digitCount(match) >= 9 ? "[phone]" : match,
    )
    .replace(/\s+/g, " ")
    .trim();

  return cleaned.slice(0, MAX_REASON_LENGTH);
};

export const cutForDisplay = (text: string): string =>
  text.length > MAX_DISPLAY_LENGTH
    ? `${text.slice(0, MAX_DISPLAY_LENGTH - 1)}…`
    : text;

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

// بترتب النصوص الحرة على أكواد وتجمع العدادات، وبترجع أعلى الفئات.
// كل الصفوف الجاية من الداتابيز بتتصنّف قبل أي قص، والقصر بيحصل على
// الفئات النهائية بس.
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
      const topText = cutForDisplay(sanitizeFreeText(top?.[0] ?? ""));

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
