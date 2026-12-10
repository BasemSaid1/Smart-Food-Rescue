import { z } from "zod";

// التواريخ اللي بتيجي من الفرونت (datetime-local) لازم تتحول لـ ISO بمنطقة
// زمنية صريحة قبل ما تتبعت. لو وصل نص من غير Z أو offset، السيرفر بيفسّره
// بتوقيته هو، فالتبرع بيتزحلق ساعتين-تلاتة (أو ساعة زيادة في التوقيت الصيفي)
// من غير أي رسالة خطأ. هنا بنقبل بس ISO 8601 بمنطقة زمنية واضحة.

const EXPLICIT_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export const INSTANT_MESSAGE =
  "Use an ISO 8601 date with a timezone, like 2026-12-10T14:30:00.000Z";

export const hasExplicitZone = (text: string): boolean =>
  EXPLICIT_ZONE.test(text.trim());

// بيرجّع Date صحيح أو null. null معناها إن القيمة مش لحظة زمنية واضحة
export const parseInstant = (value: unknown): Date | null => {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value;

  if (typeof value === "number" && Number.isFinite(value)) {
    const fromNumber = new Date(value);
    return Number.isNaN(fromNumber.getTime()) ? null : fromNumber;
  }

  if (typeof value !== "string") return null;

  const text = value.trim();
  if (!text || !hasExplicitZone(text)) return null;

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

// zod: بيقبل Date زي ما هو، ونص ISO بمنطقة زمنية، ويرفض أي حاجة تانية
export const isoInstant = (message: string = INSTANT_MESSAGE) =>
  z.preprocess((value) => parseInstant(value) ?? value, z.date({ error: message }));
