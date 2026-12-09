import { GeminiBudgetModel } from "../../DB/Models/gemini-budget.model";

const WINDOW_MS = 60 * 60 * 1000;
const LIMIT_PER_WINDOW = 60;

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

// ميزانية نداءات Gemini لكل مستخدم في الساعة. لو خلصت، الترشيح بيكمل
// بالقواعد بس من غير ما الطلب يفشل. العدّاد في مونجو وكل خطوة ذرية.
export const takeGeminiBudget = async (
  userId: string,
  now: Date = new Date(),
): Promise<boolean> => {
  const bump = async (): Promise<boolean | null> => {
    const doc = await GeminiBudgetModel.findOneAndUpdate(
      { _id: userId, resetAt: { $gt: now } },
      { $inc: { count: 1 } },
      { returnDocument: "after" },
    );
    return doc ? doc.count <= LIMIT_PER_WINDOW : null;
  };

  const inWindow = await bump();
  if (inWindow !== null) return inWindow;

  const resetAt = new Date(now.getTime() + WINDOW_MS);

  // النافذة القديمة خلصت: نبدأ واحدة جديدة
  const renewed = await GeminiBudgetModel.findOneAndUpdate(
    { _id: userId, resetAt: { $lte: now } },
    { $set: { count: 1, resetAt } },
  );
  if (renewed) return true;

  try {
    await GeminiBudgetModel.create({ _id: userId, count: 1, resetAt });
    return true;
  } catch (error) {
    // طلب تاني سبقنا وعمل السجل: نعدّ عليه
    if (!isDuplicateKey(error)) throw error;
    return (await bump()) ?? true;
  }
};

export const geminiBudgetLimit = LIMIT_PER_WINDOW;
