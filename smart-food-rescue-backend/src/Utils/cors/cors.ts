import { CorsOptions } from "cors";
import { env } from "../../Config/config.service";

// الأصول المسموحة بتيجي من WHITELIST في Config/dev.env. مفيش "*" هنا:
// الكوكيز (access / refresh / csrf) بتتبعت مع الطلب، والمواصفة بتمنع
// credentials مع أصل مفتوح.
export const allowedOrigins = (): string[] =>
  (env.WHITELIST || "").split(",").map((origin) => origin.trim()).filter(Boolean);

export const isAllowedOrigin = (origin: string): boolean =>
  allowedOrigins().includes(origin);

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // طلب من غير Origin (curl، سكربت، نفس الأصل) مش محتاج CORS
    if (!origin) return callback(null, true);
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error("Not Allowed By Cors"));
  },
  // الكوكيز لازم تتقبل وتتبعت في الطلب ومن الرد
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  // x-csrf-token لازم يكون مسموح في الـ preflight وإلا الفرونت مايقدرش يبعته
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Accept-Language",
    "X-CSRF-Token",
  ],
  exposedHeaders: ["Content-Length"],
  // الـ preflight بيتخزن 10 دقايق، فمش بنبعت OPTIONS مع كل طلب
  maxAge: 600,
  optionsSuccessStatus: 204,
};
