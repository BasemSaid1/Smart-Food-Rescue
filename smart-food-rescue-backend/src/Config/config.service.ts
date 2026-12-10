import { resolve } from "node:path";
import { config } from "dotenv";
import { isWeakSecret, minSecretLength } from "../Utils/security/weak-secret";

config({ path: resolve("./Config/dev.env") });

export const env = {
  //app
  PORT: Number(process.env.PORT) || 3650,
  MODE: (process.env.MODE || "DEVELOPMENT").trim().toUpperCase(),
  // عدد الـ proxies قدام السيرفر (Railway/Nginx = 1). 0 = مفيش proxy
  TRUST_PROXY: Number(process.env.TRUST_PROXY ?? 0),
  APPLICATION_NAME: process.env.APPLICATION_NAME || "Smart Food Rescue",
  SALT: Number(process.env.SALT) || 12,
  // db
  MONGO_URI: process.env.MONGO_URI as string,
  //email (اختياري: من غير SMTP رابط الاستعادة بيتطبع في التطوير بس)
  EMAIL_HOST: process.env.EMAIL_HOST,
  EMAIL_PORT: Number(process.env.EMAIL_PORT) || 587,
  EMAIL_USERNAME: process.env.EMAIL_USERNAME,
  EMAIL_PASSWORD: process.env.EMAIL_PASSWORD,
  EMAIL_FROM: process.env.EMAIL_FROM,
  // عنوان الفرونت اللي بيتحط في روابط الإيميل. لو فاضي بنستخدم أول عنصر في WHITELIST
  FRONTEND_URL: (process.env.FRONTEND_URL ?? "").trim().replace(/\/$/, ""),
  //jwt
  ACCESS_DONOR_SIGNATURE: process.env.ACCESS_DONOR_SIGNATURE as string,
  ACCESS_CHARITY_SIGNATURE: process.env.ACCESS_CHARITY_SIGNATURE as string,
  ACCESS_ADMIN_SIGNATURE: process.env.ACCESS_ADMIN_SIGNATURE as string,
  REFRESH_DONOR_SIGNATURE: process.env.REFRESH_DONOR_SIGNATURE as string,
  REFRESH_CHARITY_SIGNATURE: process.env.REFRESH_CHARITY_SIGNATURE as string,
  REFRESH_ADMIN_SIGNATURE: process.env.REFRESH_ADMIN_SIGNATURE as string,
  ACCESS_TOKEN_EXPIRES_IN: Number(process.env.ACCESS_TOKEN_EXPIRES_IN) || 3600,
  REFRESH_TOKEN_EXPIRES_IN:
    Number(process.env.REFRESH_TOKEN_EXPIRES_IN) || 604800,
  //White list
  // بنشيل المسافات والعناصر الفاضية من القايمة
  WHITELIST: (process.env.WHITELIST ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .join(","),
  // ai
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  // redis (اختياري): لو موجود بنستخدم pub/sub للتوسع على أكتر من instance.
  // من غيره المشروع بيشتغل عادي على instance واحدة بـ EventEmitter.
  REDIS_URL: (process.env.REDIS_URL ?? "").trim() || undefined,
};

export type Env = typeof env;

// لازم القيم دي تكون موجودة، وإلا السيرفر مابيشتغلش بقيم ناقصة
const REQUIRED_KEYS: Array<keyof Env> = [
  "MONGO_URI",
  "ACCESS_DONOR_SIGNATURE",
  "ACCESS_CHARITY_SIGNATURE",
  "ACCESS_ADMIN_SIGNATURE",
  "REFRESH_DONOR_SIGNATURE",
  "REFRESH_CHARITY_SIGNATURE",
  "REFRESH_ADMIN_SIGNATURE",
  "WHITELIST",
];

export const assertEnv = (): void => {
  if (env.MODE !== "DEVELOPMENT" && env.MODE !== "PRODUCTION")
    throw new Error(
      `MODE must be DEVELOPMENT or PRODUCTION, got "${env.MODE}"`,
    );

  if (!Number.isSafeInteger(env.TRUST_PROXY) || env.TRUST_PROXY < 0) {
    throw new Error("TRUST_PROXY must be a non-negative safe integer");
  }

  const missing = REQUIRED_KEYS.filter((key) => !env[key]);

  if (missing.length > 0)
    throw new Error(
      `Missing required values in Config/dev.env: ${missing.join(", ")}.`,
    );

  const secretKeys = REQUIRED_KEYS.filter((key) => key.endsWith("_SIGNATURE"));
  const weak = secretKeys.filter((key) => isWeakSecret(env[key] as string));

  if (weak.length > 0) {
    const message = `Weak JWT secrets (need ${minSecretLength}+ random characters, not change_me): ${weak.join(", ")}`;
    if (env.MODE === "PRODUCTION") throw new Error(message);
    console.warn(`[config] ${message}`);
  }

  if (
    !Number.isFinite(env.ACCESS_TOKEN_EXPIRES_IN) ||
    env.ACCESS_TOKEN_EXPIRES_IN <= 0
  )
    throw new Error(
      "ACCESS_TOKEN_EXPIRES_IN must be a positive number of seconds",
    );

  if (
    !Number.isFinite(env.REFRESH_TOKEN_EXPIRES_IN) ||
    env.REFRESH_TOKEN_EXPIRES_IN <= 0
  )
    throw new Error(
      "REFRESH_TOKEN_EXPIRES_IN must be a positive number of seconds",
    );
};
