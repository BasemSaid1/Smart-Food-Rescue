import Mail from "nodemailer/lib/mailer";
import { BadRequestsExceptions } from "../response/error.response";
import { createTransport } from "nodemailer";
import { env } from "../../Config/config.service";

export const isEmailConfigured = (): boolean => {
  return Boolean(env.EMAIL_USERNAME && env.EMAIL_PASSWORD);
};

export const sendEmail = async (data: Mail.Options): Promise<void> => {
  if (!data.html && !data.attachments?.length && !data.text) {
    throw new BadRequestsExceptions("Missing Email Content");
  }

  if (!isEmailConfigured()) {
    throw new BadRequestsExceptions("Email service is not configured");
  }

  const transporter = createTransport({
    host: env.EMAIL_HOST || "smtp.gmail.com",
    port: env.EMAIL_PORT,
    secure: env.EMAIL_PORT === 465,
    auth: {
      user: env.EMAIL_USERNAME,
      pass: env.EMAIL_PASSWORD,
    },
  });

  await transporter.sendMail({
    ...data,
    from: `"Smart Food Rescue" <${env.EMAIL_USERNAME}>`,
  });
};
