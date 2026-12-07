import { CorsOptions } from "cors";
import { env } from "../../Config/config.service";

const WhiteList: string[] = (env.WHITELIST || "").split(",").filter(Boolean);
export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (WhiteList.includes(origin)) return callback(null, true);
    return callback(new Error("Not Allowed By Cors"));
  },
};
