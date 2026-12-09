import { createTransport, Transporter } from "nodemailer";
import { env } from "../../Config/config.service";

let transporter: Transporter | null = null;

// node --test بيحط NODE_TEST_CONTEXT، فالاختبارات مابتبعتش إيميلات حقيقية
// حتى لو dev.env فيه بيانات SMTP
export const isMailConfigured = (): boolean =>
  !process.env.NODE_TEST_CONTEXT &&
  Boolean(env.EMAIL_HOST && env.EMAIL_USERNAME && env.EMAIL_PASSWORD);

const getTransporter = (): Transporter => {
  if (!transporter) {
    transporter = createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      // 465 = TLS مباشر، غيره (587) بيرقّي الاتصال بـ STARTTLS
      secure: env.EMAIL_PORT === 465,
      auth: { user: env.EMAIL_USERNAME, pass: env.EMAIL_PASSWORD },
    });
  }
  return transporter;
};

// بيرجّع true لو الإيميل اتبعت. لو الـ SMTP مش مضبوط بيرجّع false من غير ما يرمي.
export const sendResetPasswordEmail = async ({
  to,
  link,
  minutes,
}: {
  to: string;
  link: string;
  minutes: number;
}): Promise<boolean> => {
  if (!isMailConfigured()) return false;

  const app = env.APPLICATION_NAME;

  await getTransporter().sendMail({
    from: env.EMAIL_FROM || env.EMAIL_USERNAME,
    to,
    subject: `${app}: reset your password`,
    text: [
      `We received a request to reset your ${app} password.`,
      `Open this link within ${minutes} minutes:`,
      link,
      "If you did not ask for this, you can ignore this email.",
    ].join("\n\n"),
    html: `
      <p>We received a request to reset your <strong>${app}</strong> password.</p>
      <p><a href="${link}">Reset your password</a> (valid for ${minutes} minutes)</p>
      <p style="color:#64748b">If you did not ask for this, you can ignore this email.</p>
    `,
  });

  return true;
};
