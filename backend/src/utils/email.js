import { env } from "../config/env.js";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

const layout = (title, body) => `
<div style="font-family:Segoe UI,Arial,sans-serif;background:#f3f5f9;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:32px;color:#0f172a">
    <h2 style="margin:0 0 16px;color:#2646e8">${title}</h2>${body}
    <p style="margin-top:32px;font-size:12px;color:#64748b">
      You are receiving this email because of activity on your Hirely account.
    </p>
  </div>
</div>`;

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
        "Verify your email",
        `<p>Hi ${name},</p>
         <p>Your verification code is:</p>
         <p style="font-size:32px;letter-spacing:8px;font-weight:700">${otp}</p>
         <p>It expires in 10 minutes.</p>`,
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
