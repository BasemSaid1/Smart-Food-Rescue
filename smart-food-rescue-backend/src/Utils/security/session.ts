import { createHash, randomBytes } from "node:crypto";
import { Request } from "express";
import { Types } from "mongoose";
import { HSessionDocument, SessionModel } from "../../DB/Models/session.model";
import { HUserDocument } from "../../DB/Models/user.model";
import { env } from "../../Config/config.service";
import { UnauthorizedExceptions } from "../response/error.response";
import { createAccessToken, createRefreshToken } from "./token";

export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const newResetToken = (): { token: string; hash: string } => {
  const token = randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
};

const clientInfo = (
  req?: Request,
): { userAgent?: string; ip?: string } => {
  if (!req) return {};
  const userAgent = req.headers?.["user-agent"];
  return {
    ...(typeof userAgent === "string" ? { userAgent } : {}),
    ...(req.ip ? { ip: req.ip } : {}),
  };
};

export const createSession = async ({
  user,
  req,
}: {
  user: HUserDocument;
  req?: Request;
}): Promise<{
  session: HSessionDocument;
  accessToken: string;
  refreshToken: string;
}> => {
  const sessionId = new Types.ObjectId();
  const refreshToken = createRefreshToken(user, sessionId.toString());

  const session = await SessionModel.create({
    _id: sessionId,
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN * 1000),
    lastUsedAt: new Date(),
    ...clientInfo(req),
  });

  return {
    session,
    accessToken: createAccessToken(user),
    refreshToken,
  };
};

// بياخد التوكن القديم، يتأكد إنه هو نفسه المخزن، وبعدين يدوّر الهاش
export const rotateSession = async ({
  user,
  sessionId,
  presentedToken,
}: {
  user: HUserDocument;
  sessionId: string;
  presentedToken: string;
}): Promise<{ accessToken: string; refreshToken: string }> => {
  const session = await SessionModel.findOne({
    _id: sessionId,
    userId: user._id,
    revokedAt: { $exists: false },
  });

  if (!session)
    throw new UnauthorizedExceptions("Session expired, please sign in again");

  // توكن مش مطابق = استخدام لتوكن قديم أو مسروق: نقفل الجلسة
  if (session.refreshTokenHash !== hashToken(presentedToken)) {
    await SessionModel.updateOne(
      { _id: session._id },
      { $set: { revokedAt: new Date() } },
    );
    throw new UnauthorizedExceptions("Session expired, please sign in again");
  }

  const refreshToken = createRefreshToken(user, session._id.toString());

  await SessionModel.updateOne(
    { _id: session._id },
    {
      $set: {
        refreshTokenHash: hashToken(refreshToken),
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_IN * 1000),
      },
    },
  );

  return { accessToken: createAccessToken(user), refreshToken };
};

export const revokeSession = async (sessionId: string): Promise<void> => {
  await SessionModel.updateOne(
    { _id: sessionId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
};

export const revokeAllSessionsForUser = async (
  userId: Types.ObjectId,
): Promise<void> => {
  await SessionModel.updateMany(
    { userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
};
