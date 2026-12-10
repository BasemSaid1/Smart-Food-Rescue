import { env } from "../../Config/config.service";

const TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 2;

export const isGeminiConfigured = (): boolean => {
  return Boolean(env.GEMINI_API_KEY);
};

interface IAttempt {
  text: string | null;
  retryable: boolean;
  reason: string;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// محاولة واحدة بوقت محدد. بنفرق بين الخطأ المؤقت (شبكة أو 5xx أو 429)
// والخطأ الثابت (مفتاح غلط أو طلب مرفوض) اللي مش مستاهل إعادة محاولة.
const callOnce = async (prompt: string): Promise<IAttempt> => {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // المفتاح في هيدر مش في الـ query string: عناوين الطلبات بتتسجل
          // في اللوجات والـ proxies، والـ query string بيظهر فيها
          "x-goog-api-key": env.GEMINI_API_KEY as string,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      return {
        text: null,
        retryable: response.status >= 500 || response.status === 429,
        reason: `status ${response.status}`,
      };
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? null;

    return { text, retryable: text === null, reason: text ? "ok" : "empty reply" };
  } catch (error) {
    // مهلة أو مشكلة شبكة: يستاهل محاولة تانية
    return {
      text: null,
      retryable: true,
      reason: (error as Error).message,
    };
  }
};

// بترجع نص الرد، أو null لو الإعداد مش موجود أو كل المحاولات فشلت
// عشان المشروع يفضل شغال بالـ rule based recommender
export const askGemini = async (prompt: string): Promise<string | null> => {
  if (!env.GEMINI_API_KEY) return null;

  let lastReason = "no attempt";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const result = await callOnce(prompt);

    if (result.text) return result.text;

    lastReason = result.reason;

    if (!result.retryable) break;
    if (attempt < MAX_ATTEMPTS) await sleep(400 * attempt);
  }

  // سطر واحد بس في التيرمنال: السبب واضح والموقع بيكمل بالقواعد
  console.warn(
    `[gemini] unavailable (${lastReason}) after ${MAX_ATTEMPTS} attempt(s), using the built-in rules`,
  );

  return null;
};
