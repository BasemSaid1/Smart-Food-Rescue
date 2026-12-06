import { resolve } from "node:path";
import { config } from "dotenv";

config({ path: resolve("./Config/dev.env") });

export const env = {
  //app
  PORT: Number(process.env.PORT) || 3650,
  MODE: process.env.MODE || "DEVELOPMENT",
  APPLICATION_NAME: process.env.APPLICATION_NAME || "Smart Food Rescue",
  SALT: Number(process.env.SALT) || 12,
  // db
  MONGO_URI: process.env.MONGO_URI as string,
  //email
  // EMAIL_HOST: process.env.EMAIL_HOST,
  // EMAIL_PORT: Number(process.env.EMAIL_PORT) || 587,
  // EMAIL_USERNAME: process.env.EMAIL_USERNAME as string,
  // EMAIL_PASSWORD: process.env.EMAIL_PASSWORD as string,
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
  WHITELIST: process.env.WHITELIST as string,
  // ai
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.8-flash",
};

export type Env = typeof env;
