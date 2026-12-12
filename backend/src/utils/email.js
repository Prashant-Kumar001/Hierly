import { env } from "../config/env.js";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

const layout = (title, body) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="
  margin:0;
  padding:0;
  background-color:#f4f6fb;
  font-family:Arial,Helvetica,sans-serif;
">
  <table width="100%" cellpadding="0" cellspacing="0"
    style="background-color:#f4f6fb;padding:40px 16px;">
    <tr>
      <td align="center">

        <table width="100%" cellpadding="0" cellspacing="0"
          style="
            max-width:520px;
            background:#ffffff;
            border-radius:16px;
            overflow:hidden;
            border:1px solid #e8ebf2;
          ">

          <!-- Header -->
          <tr>
            <td style="padding:28px 36px;border-bottom:1px solid #f0f1f5;">
              <h1 style="
                margin:0;
                font-size:25px;
                font-weight:800;
                letter-spacing:-1px;
                color:#3155e7;
              ">
                Hirely<span style="color:#111827;">.</span>
              </h1>
              <p style="
                margin:6px 0 0;
                color:#94a3b8;
                font-size:12px;
                letter-spacing:1.5px;
                text-transform:uppercase;
              ">
                Your career starts here
              </p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:36px;">

              <div style="
                width:48px;
                height:48px;
                line-height:48px;
                text-align:center;
                background:#eef2ff;
                border-radius:12px;
                font-size:23px;
                margin-bottom:24px;
              ">
                ✉
              </div>

              <h2 style="
                margin:0 0 14px;
                font-size:25px;
                line-height:1.3;
                color:#111827;
                letter-spacing:-0.5px;
              ">
                ${title}
              </h2>

              ${body}

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="
              padding:24px 36px;
              background:#fafbfe;
              border-top:1px solid #eef0f5;
            ">
              <p style="
                margin:0 0 8px;
                color:#475569;
                font-size:13px;
                font-weight:600;
              ">
                The Hirely Team
              </p>

              <p style="
                margin:0;
                color:#94a3b8;
                font-size:12px;
                line-height:1.7;
              ">
                You received this email because someone used
                this email address to access a Hirely account.
                If this wasn't you, you can safely ignore this email.
              </p>

              <p style="
                margin:18px 0 0;
                color:#cbd5e1;
                font-size:11px;
              ">
                © ${new Date().getFullYear()} Hirely. All rights reserved.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>
`;

const button = (href, label) =>
  `<p><a href="${href}" style="display:inline-block;background:#2646e8;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${label}</a></p>`;

export const sendEmail = async ({ to, subject, html }) => {
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) {
    console.error("Brevo configuration is missing.");
    return;
  }

  try {
    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": env.BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: "Hirely",
          email: env.BREVO_SENDER_EMAIL,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(result.message || `Brevo API error: ${response.status}`);
    }

    console.log(`Email sent successfully to ${to}`);
    return result;
  } catch (err) {
    console.error("Email failed:", err.message);
    throw err;
  }
};

export const emails = {
  otp: (to, name, otp) =>
    sendEmail({
      to,
      subject: "Verify your email",
     
html: layout(
  "Verify your email address",
  `
    <p style="
      margin:0 0 12px;
      font-size:15px;
      color:#334155;
      line-height:1.7;
    ">
      Hi <strong style="color:#0f172a;">${name}</strong>,
    </p>

    <p style="
      margin:0 0 24px;
      font-size:14px;
      color:#64748b;
      line-height:1.7;
    ">
      Welcome to Hirely! We're excited to have you on board.
      To complete your registration, please verify your
      email address using the code below.
    </p>

    <!-- OTP Box -->
    <div style="
      background:#f5f7ff;
      border:1px solid #dfe5ff;
      border-radius:12px;
      padding:24px 16px;
      text-align:center;
      margin:0 0 22px;
    ">
      <p style="
        margin:0 0 12px;
        color:#64748b;
        font-size:12px;
        font-weight:600;
        letter-spacing:1.5px;
        text-transform:uppercase;
      ">
        Your verification code
      </p>

      <p style="
        margin:0;
        color:#3155e7;
        font-size:34px;
        font-weight:800;
        letter-spacing:10px;
      ">
        ${otp}
      </p>
    </div>

    <p style="
      margin:0 0 20px;
      font-size:13px;
      color:#64748b;
      line-height:1.7;
    ">
      <strong style="color:#334155;">⏱ Expires in 10 minutes.</strong>
      Please enter this code to verify your email.
    </p>

    <div style="
      padding:14px;
      background:#fff8ed;
      border-radius:8px;
      border:1px solid #ffebc7;
    ">
      <p style="
        margin:0;
        color:#9a6700;
        font-size:12px;
        line-height:1.6;
      ">
        <strong>Security tip:</strong> Never share this code
        with anyone. Hirely will never ask you to share
        your verification code.
      </p>
    </div>
  `
),

    }),

  resetPassword: (to, name, link) =>
    sendEmail({
      to,
      subject: "Reset your password",
      html: layout(
        "Reset your password",
        `<p>Hi ${name},</p>
         <p>Use the button below to choose a new password. The link expires in 15 minutes.</p>
         ${button(link, "Reset password")}`,
      ),
    }),

  interview: (
    to,
    name,
    { jobTitle, companyName, date, time, meetingLink, notes },
  ) =>
    sendEmail({
      to,
      subject: `Interview scheduled: ${jobTitle} at ${companyName}`,
      html: layout(
        "Your interview is scheduled",
        `<p>Hi ${name},</p>
         <p><b>${companyName}</b> has scheduled an interview for <b>${jobTitle}</b>.</p>
         <p><b>Date:</b> ${new Date(date).toDateString()}<br/>
         <b>Time:</b> ${time}</p>
         ${notes ? `<p><b>Notes:</b> ${notes}</p>` : ""}
         ${button(meetingLink, "Join meeting")}`,
      ),
    }),

  statusUpdate: (to, name, { jobTitle, companyName, status }) =>
    sendEmail({
      to,
      subject: `Application update: ${jobTitle}`,
      html: layout(
        "Application update",
        `<p>Hi ${name},</p>
         <p>Your application for <b>${jobTitle}</b> at <b>${companyName}</b> is now <b>${status.replace("_", " ")}</b>.</p>
         ${button(`${env.CLIENT_URL}/applications`, "View application")}`,
      ),
    }),

  companyReview: (to, name, { companyName, approved }) =>
    sendEmail({
      to,
      subject: `Company ${approved ? "approved" : "verification revoked"}: ${companyName}`,
      html: layout(
        approved ? "Your company is verified" : "Verification update",
        `<p>Hi ${name},</p>
         <p>${
           approved
             ? `<b>${companyName}</b> has been verified. You can now publish jobs.`
             : `Verification for <b>${companyName}</b> was not approved. Please update your company details and contact support.`
         }</p>`,
      ),
    }),

  jobAlert: (to, name, jobs) =>
    sendEmail({
      to,
      subject: `${jobs.length} new job${jobs.length > 1 ? "s" : ""} matching your alert`,
      html: layout(
        "New jobs for you",
        `<p>Hi ${name},</p>
         <ul>
           ${jobs
             .map(
               (j) =>
                 `<li><a href="${env.CLIENT_URL}/jobs/${j._id}">${j.title}</a> - ${j.companyName} (${j.location})</li>`,
             )
             .join("")}
         </ul>
         ${button(`${env.CLIENT_URL}/jobs`, "Browse all jobs")}`,
      ),
    }),
};

// New message notification
emails.newMessage = (to, name, { from, jobTitle, preview }) =>
  sendEmail({
    to,
    subject: `New message from ${from}`,
    html: layout(
      "You have a new message",
      `<p>Hi ${name},</p>
       <p><b>${from}</b> wrote about <b>${jobTitle}</b>:</p>
       <blockquote style="border-left:3px solid #2646e8;margin:12px 0;padding-left:12px">${preview}</blockquote>
       ${button(`${env.CLIENT_URL}/messages`, "Open messages")}`,
    ),
  });

// New applicant notification
emails.newApplicant = (to, name, { applicant, jobTitle, jobId }) =>
  sendEmail({
    to,
    subject: `New applicant for ${jobTitle}`,
    html: layout(
      "New applicant",
      `<p>Hi ${name},</p>
       <p><b>${applicant}</b> applied for <b>${jobTitle}</b>.</p>
       ${button(`${env.CLIENT_URL}/recruiter/jobs/${jobId}/applicants`, "Review applicants")}`,
    ),
  });

// Platform announcement
emails.announcement = (to, name, message) =>
  sendEmail({
    to,
    subject: "Platform announcement",
    html: layout("Announcement", `<p>Hi ${name},</p><p>${message}</p>`),
  });
