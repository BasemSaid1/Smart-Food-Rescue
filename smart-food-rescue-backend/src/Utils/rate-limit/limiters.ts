import rateLimit, { RateLimitRequestHandler } from "express-rate-limit";

const make = (
  windowMs: number,
  limit: number,
  message: string,
): RateLimitRequestHandler =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { status: 429, message },
  });

// كل حد على حدة بدل حد واحد للكل
export const loginLimiter = make(
  15 * 60 * 1000,
  10,
  "Too many login attempts, try again in a few minutes",
);

export const signupLimiter = make(
  60 * 60 * 1000,
  10,
  "Too many signup attempts from this address, try again later",
);

export const refreshLimiter = make(
  15 * 60 * 1000,
  120,
  "Too many token refreshes, try again later",
);

export const passwordResetLimiter = make(
  60 * 60 * 1000,
  5,
  "Too many password reset requests, try again later",
);

export const aiLimiter = make(
  60 * 1000,
  30,
  "Too many AI requests, slow down a bit",
);

export const verifyEmailLimiter = make(
  15 * 60 * 1000,
  15,
  "Too many verification attempts, try again in a few minutes",
);
