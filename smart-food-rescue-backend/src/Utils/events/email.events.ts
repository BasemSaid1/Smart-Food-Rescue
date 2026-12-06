import { EventEmitter } from "node:events";
import Mail from "nodemailer/lib/mailer";
import { template } from "../email/verify.email.template";
import { isEmailConfigured, sendEmail } from "../email/send.email";

export const emailEvents = new EventEmitter();

interface IEmail extends Mail.Options {
  otp: string;
  userName: string;
}

emailEvents.on("confirmEmail", async (data: IEmail) => {
  try {
    if (!isEmailConfigured()) {
      console.log(`[confirmEmail] SMTP not configured - OTP for ${data.to}: ${data.otp}`);
      return;
    }
    data.subject = "Confirm Your Email";
    data.html = template(data.otp, data.userName, data.subject);
    await sendEmail(data);
  } catch (error) {
    console.error("fail to send email", error);
  }
});
