export const template = (
  code: string,
  userName: string,
  subject: string,
): string => `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8" />
<title>Confirm Your Email</title>
</head>
<body style="margin:0; padding:0; background-color:#eeeeee; font-family: Arial, Helvetica, sans-serif;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eeeeee; padding:30px 0;">
    <tr>
      <td align="center">

        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:6px; overflow:hidden;">

          <tr>
            <td style="background-color:#16a34a; padding:30px 20px; text-align:center;">
              <h1 style="color:#ffffff; margin:0; font-size:26px; font-weight:bold;">${subject}</h1>
            </td>
          </tr>

          <tr>
            <td style="padding:35px 40px 10px;">
              <p style="font-size:18px; color:#16a34a; font-weight:bold; margin:0 0 20px;">
                Hello ${userName},
              </p>
              <p style="font-size:14px; color:#333333; line-height:1.7; margin:0 0 25px;">
                Thank you for joining Smart Food Rescue. Use the code below to activate your account:
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:0 40px 25px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background-color:#16a34a; border-radius:5px; padding:14px 30px;">
                    <span style="color:#ffffff; font-size:18px; font-weight:bold; letter-spacing:2px;">
                      ${code}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:10px 40px 30px;">
              <p style="font-size:14px; color:#333333; margin:0 0 20px;">
                If you did not create this account, please ignore this email.
              </p>
              <p style="font-size:14px; color:#333333; margin:0;">
                Best regards,<br/>
                Smart Food Rescue Team
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color:#f3f3f3; padding:20px 40px; text-align:center;">
              <p style="font-size:12px; color:#888888; margin:0;">
                Smart Food Rescue - graduation project
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`;
