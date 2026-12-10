import { randomInt } from "node:crypto";
import { Types } from "mongoose";
import { UserModel } from "../../DB/Models/user.model";
import {
  BadRequestsExceptions,
  NotFoundExceptions,
} from "../../Utils/response/error.response";
import { hashToken } from "../../Utils/security/session";
import {
  isMailConfigured,
  sendResetPasswordEmail,
  sendVerificationEmail,
} from "../../Utils/email/mailer";
import { env } from "../../Config/config.service";

const CODE_TTL_MS = 30 * 60 * 1000;

export interface IVerificationCode {
  code: string;
  hash: string;
  expiresAt: Date;
}

// نتيجة محاولة التوصيل: إتبعت؟ فشل؟ والسبب للوج بتاع المطور بس
export interface IDeliveryResult {
  sent: boolean;
  failed: boolean;
  reason?: string;
}

export const newVerificationCode = (): IVerificationCode => {
  const code = String(randomInt(100000, 1000000));

  return {
    code,
    hash: hashToken(code),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  };
};

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// الكود بيتبعت بالإيميل بس. مفيش طباعة في التيرمنال ولا رجوع للفرونت.
// لو الإرسال فشل بنسجّل السبب للمطور وبيرجع failed عشان الشاشة تقول
// للمستخدم "مش قادرين نبعت الكود دلوقتي، جرب تاني".
export const deliverVerificationCode = async ({
  to,
  code,
  userName,
}: {
  to: string;
  code: string;
  userName: string;
}): Promise<IDeliveryResult> => {
  const minutes = CODE_TTL_MS / 60000;

  if (!isMailConfigured()) {
    const reason =
      "SMTP is not configured (EMAIL_HOST, EMAIL_USERNAME and EMAIL_PASSWORD are empty)";
    console.error(`[verifyEmail] Email send failed: ${reason}`);
    return { sent: false, failed: true, reason };
  }

  try {
    await sendVerificationEmail({ to, code, minutes, userName });
    return { sent: true, failed: false };
  } catch (error) {
    const reason = reasonOf(error);
    console.error(`[verifyEmail] Email send failed: ${reason}`);
    return { sent: false, failed: true, reason };
  }
};

// التحقق من الكود واستهلاكه مرة واحدة
export const consumeVerificationCode = async ({
  email,
  code,
}: {
  email: string;
  code: string;
}): Promise<Types.ObjectId> => {
  const user = await UserModel.findOne({
    email,
    emailVerificationCodeHash: hashToken(code),
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select("_id confirmedAt");

  if (!user) {
    const exists = await UserModel.exists({ email });

    if (!exists) throw new NotFoundExceptions("No account with this email");

    throw new BadRequestsExceptions("This code is wrong or has expired");
  }

  if (user.confirmedAt) {
    await UserModel.updateOne(
      { _id: user._id },
      {
        $unset: {
          emailVerificationCodeHash: 1,
          emailVerificationExpiresAt: 1,
        },
      },
    );

    return user._id;
  }

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: { confirmedAt: new Date() },
      $unset: {
        emailVerificationCodeHash: 1,
        emailVerificationExpiresAt: 1,
      },
    },
  );

  return user._id;
};

// نفس الفكرة لإيميل استعادة الباسورد: إرسال بس، والسبب في اللوج
export const sendResetEmail = async ({
  to,
  link,
  minutes,
  userName,
}: {
  to: string;
  link: string;
  minutes: number;
  userName: string;
}): Promise<IDeliveryResult> => {
  if (!isMailConfigured()) {
    const reason =
      "SMTP is not configured (EMAIL_HOST, EMAIL_USERNAME and EMAIL_PASSWORD are empty)";
    console.error(`[resetPassword] Email send failed: ${reason}`);
    return { sent: false, failed: true, reason };
  }

  try {
    await sendResetPasswordEmail({ to, link, minutes, userName });
    return { sent: true, failed: false };
  } catch (error) {
    const reason = reasonOf(error);
    console.error(`[resetPassword] Email send failed: ${reason}`);
    return { sent: false, failed: true, reason };
  }
};

export const isProduction = (): boolean => env.MODE === "PRODUCTION";
