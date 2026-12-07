const WINDOW_MS = 60 * 60 * 1000;
const LIMIT_PER_WINDOW = 60;

interface IBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, IBucket>();

// ميزانية نداءات Gemini لكل مستخدم في الساعة. لو خلصت، الترشيح بيكمل
// بالقواعد بس من غير ما الطلب يفشل.
export const takeGeminiBudget = (userId: string): boolean => {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const bucket = buckets.get(userId);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }

  if (bucket.count >= LIMIT_PER_WINDOW) return false;

  bucket.count += 1;
  return true;
};

export const geminiBudgetLimit = LIMIT_PER_WINDOW;
