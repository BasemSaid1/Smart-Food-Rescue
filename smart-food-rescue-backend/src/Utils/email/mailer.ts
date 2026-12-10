import { createTransport, Transporter } from "nodemailer";
import { env } from "../../Config/config.service";

let transporter: Transporter | null = null;

// في التستات بنعتبر البريد متظبط ونسجّل الرسالة في outbox بدل ما نبعتها،
// عشان الاختبارات تقدر تقرا الكود أو اللينك من الإيميل نفسه
const inTests = (): boolean => Boolean(process.env.NODE_TEST_CONTEXT);

export interface ISentEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export const outbox: ISentEmail[] = [];

export const isMailConfigured = (): boolean =>
  inTests() || Boolean(env.EMAIL_HOST && env.EMAIL_USERNAME && env.EMAIL_PASSWORD);

const getTransporter = (): Transporter => {
  if (!transporter) {
    transporter = createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      // 465 = TLS مباشر، غيره (587) بيرقّي الاتصال بـ STARTTLS
      secure: env.EMAIL_PORT === 465,
      auth: { user: env.EMAIL_USERNAME, pass: env.EMAIL_PASSWORD },
      // من غير مهلة، السيرفر ممكن يعلّق دقيقة كاملة لو الـ SMTP مش بيرد
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporter;
};

const BRAND = "#15803d";
const INK = "#333333";
const APP = (): string => env.APPLICATION_NAME;

// نفس شكل التمبلت في مشروع باسم (Social-Media-App-Backend): كارت 600px على
// خلفية رمادية، هيدر ملون فيه العنوان، تحية باسم المستخدم، البلوك في النص
// (كود أو زرار)، تذييل رمادي فيه حقوق النشر ولينك الدعم.
const layout = ({
  title,
  userName,
  intro,
  block,
  expiry,
  note,
  footerNote,
}: {
  title: string;
  userName: string;
  intro: string;
  block: string;
  expiry: string;
  note: string;
  footerNote: string;
}): string => `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
</head>
<body style="margin:0; padding:0; background-color:#eeeeee; font-family: Arial, Helvetica, sans-serif;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eeeeee; padding:30px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%; max-width:600px; background-color:#ffffff; border-radius:6px; overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background-color:${BRAND}; padding:30px 20px; text-align:center;">
              <h1 style="color:#ffffff; margin:0; font-size:24px; font-weight:bold;">${title}</h1>
              <p style="color:#d1fae5; margin:6px 0 0; font-size:13px;">${APP()}</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:35px 40px 10px;">
              <p style="font-size:18px; color:${BRAND}; font-weight:bold; margin:0 0 20px;">
                Hello ${userName},
              </p>
              <p style="font-size:14px; color:${INK}; line-height:1.7; margin:0 0 25px;">
                ${intro}
              </p>
            </td>
          </tr>

          <!-- Code or button -->
          <tr>
            <td style="padding:0 40px 25px;">
              ${block}
            </td>
          </tr>

          <!-- Expiry -->
          <tr>
            <td style="padding:0 40px 20px;">
              <p style="font-size:14px; color:${INK}; line-height:1.7; margin:0;">
                ${expiry}
              </p>
            </td>
          </tr>

          <!-- Footer note -->
          <tr>
            <td style="padding:10px 40px 30px;">
              <p style="font-size:14px; color:${INK}; margin:0 0 20px;">
                ${note}
              </p>
              <p style="font-size:14px; color:${INK}; margin:0;">
                Best regards,<br/>
                ${APP()} Team
              </p>
            </td>
          </tr>

          <!-- Bottom footer -->
          <tr>
            <td style="background-color:#f3f3f3; padding:20px 40px; text-align:center;">
              <p style="font-size:12px; color:#888888; margin:0 0 8px;">
                &copy; ${new Date().getFullYear()} ${APP()}. All rights reserved.
              </p>
              <p style="font-size:12px; margin:0;">
                <span style="color:#888888;">${footerNote}</span>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;

const codeBlock = (code: string): string => `
  <table role="presentation" cellpadding="0" cellspacing="0">
    <tr>
      <td style="background-color:${BRAND}; border-radius:5px; padding:14px 30px;">
        <span style="color:#ffffff; font-size:22px; font-weight:bold; letter-spacing:6px;">${code}</span>
      </td>
    </tr>
  </table>`;

const buttonBlock = (link: string, label: string): string => `
  <table role="presentation" cellpadding="0" cellspacing="0">
    <tr>
      <td style="background-color:${BRAND}; border-radius:5px;">
        <a href="${link}" style="display:inline-block; padding:14px 30px; color:#ffffff; font-size:16px; font-weight:bold; text-decoration:none;">
          ${label}
        </a>
      </td>
    </tr>
  </table>
  <p style="font-size:12px; color:#888888; line-height:1.6; margin:18px 0 0; word-break:break-all;">
    If the button does not work, copy this link into your browser:<br/>
    <a href="${link}" style="color:${BRAND};">${link}</a>
  </p>`;

export const renderVerificationEmail = ({
  code,
  minutes,
  userName,
}: {
  code: string;
  minutes: number;
  userName: string;
}): { subject: string; text: string; html: string } => {
  const subject = "Confirm Your Email";

  const text = [
    `Hello ${userName},`,
    `Thank you for signing up with ${APP()}. Use this code to confirm your email: ${code}`,
    `This code expires in ${minutes} minutes.`,
    "If you did not sign up for this account, please ignore this email.",
    `${APP()} Team`,
  ].join("\n\n");

  const html = layout({
    title: subject,
    userName,
    intro: `Thank you for signing up with ${APP()}. To finish creating your account, use the confirmation code below.`,
    block: codeBlock(code),
    expiry: `This code expires in <strong>${minutes} minutes</strong>.`,
    note: "If you did not sign up for this account, please ignore this email and nothing will change.",
    footerNote: `You are receiving this email because someone signed up for ${APP()} with this address.`,
  });

  return { subject, text, html };
};

export const renderResetPasswordEmail = ({
  link,
  minutes,
  userName,
}: {
  link: string;
  minutes: number;
  userName: string;
}): { subject: string; text: string; html: string } => {
  const subject = "Reset Your Password";

  const text = [
    `Hello ${userName},`,
    `We received a request to reset your ${APP()} password. Open this link to choose a new password: ${link}`,
    `This link expires in ${minutes} minutes and works once.`,
    "If you did not ask for this, you can ignore this email and your password stays the same.",
    `${APP()} Team`,
  ].join("\n\n");

  const html = layout({
    title: subject,
    userName,
    intro: `We received a request to reset your ${APP()} password. Choose a new password with the button below.`,
    block: buttonBlock(link, "Choose a new password"),
    expiry: `This link expires in <strong>${minutes} minutes</strong> and works once.`,
    note: "If you did not ask for this, you can ignore this email and your password stays the same.",
    footerNote: `You are receiving this email because a password reset was requested for your ${APP()} account.`,
  });

  return { subject, text, html };
};

const deliver = async ({
  to,
  subject,
  text,
  html,
}: ISentEmail): Promise<boolean> => {
  if (inTests()) {
    outbox.push({ to, subject, text, html });
    return true;
  }

  if (!isMailConfigured()) return false;

  await getTransporter().sendMail({
    from: env.EMAIL_FROM || env.EMAIL_USERNAME,
    to,
    subject,
    text,
    html,
  });

  return true;
};

export const sendVerificationEmail = async ({
  to,
  code,
  minutes,
  userName,
}: {
  to: string;
  code: string;
  minutes: number;
  userName: string;
}): Promise<boolean> => {
  const { subject, text, html } = renderVerificationEmail({
    code,
    minutes,
    userName,
  });

  return deliver({ to, subject, text, html });
};

export const sendResetPasswordEmail = async ({
  to,
  link,
  minutes,
  userName,
}: {
  to: string;
  link: string;
  minutes: number;
  userName: string;
}): Promise<boolean> => {
  const { subject, text, html } = renderResetPasswordEmail({
    link,
    minutes,
    userName,
  });

  return deliver({ to, subject, text, html });
};
