import nodemailer from "nodemailer";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");

  if (!host || !user || !pass) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
}

const nivelHeader = `
  <div style="text-align: center; margin-bottom: 32px;">
    <div style="display: inline-block; width: 48px; height: 48px; background-color: #1e3a8a; border-radius: 10px; margin-bottom: 12px; position: relative;">
      <div style="position: absolute; left: 10px; bottom: 8px; width: 7px; height: 10px; background: rgba(255,255,255,0.4); border-radius: 1px;"></div>
      <div style="position: absolute; left: 20px; bottom: 8px; width: 7px; height: 18px; background: rgba(255,255,255,0.7); border-radius: 1px;"></div>
      <div style="position: absolute; left: 30px; bottom: 8px; width: 7px; height: 26px; background: #ffffff; border-radius: 1px;"></div>
    </div>
    <h1 style="font-size: 26px; font-weight: 700; color: #1a1a2e; margin: 0;">Nivel</h1>
    <p style="color: #6b7280; font-size: 13px; margin: 4px 0 0;">Construction Project Management</p>
  </div>
`;

const nivelFooter = `
  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
  <div style="text-align: center;">
    <p style="font-size: 12px; color: #9ca3af; margin: 0;">
      Nivel — Professional Construction Management
    </p>
    <p style="font-size: 11px; color: #9ca3af; margin: 4px 0 0;">
      &copy; ${new Date().getFullYear()} Nivel. All rights reserved.
    </p>
  </div>
`;

function emailWrapper(content: string): string {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; color: #1a1a2e; background-color: #ffffff;">
      ${nivelHeader}
      ${content}
      ${nivelFooter}
    </div>
  `;
}

async function sendMail(options: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.log("[Email] SMTP not configured — skipping email send.");
    return false;
  }

  const fromName = process.env.SMTP_FROM_NAME || "Nivel";
  const fromEmail = process.env.SMTP_USER?.trim();

  try {
    await t.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      replyTo: options.replyTo,
    });
    return true;
  } catch (err) {
    console.error("[Email] Failed to send:", err);
    return false;
  }
}

export async function sendWelcomeEmail(name: string, email: string): Promise<boolean> {
  const firstName = name.split(" ")[0] || name;

  return sendMail({
    to: email,
    subject: "Welcome to Nivel — Your Construction Management Platform",
    html: emailWrapper(`
      <h2 style="font-size: 22px; margin-bottom: 16px;">Welcome, ${firstName}!</h2>
      <p style="font-size: 16px; line-height: 1.6; color: #374151;">
        Your Nivel account is ready. You now have access to professional construction project management tools including:
      </p>
      <ul style="font-size: 15px; line-height: 1.8; color: #374151; padding-left: 20px;">
        <li><strong>CPM Scheduling</strong> — Critical Path Method scheduling with automatic float calculations</li>
        <li><strong>EVM Analytics</strong> — Earned Value Management with SPI, CPI, and variance tracking</li>
        <li><strong>Progress Tracking</strong> — Real-time project dashboards and milestone monitoring</li>
        <li><strong>Baseline Management</strong> — Snapshot and compare project performance over time</li>
      </ul>
      <div style="text-align: center; margin: 32px 0;">
        <a href="https://nivelpm.app/login"
           style="display: inline-block; background-color: #1e3a8a; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
          Sign In to Your Account
        </a>
      </div>
      <p style="font-size: 14px; color: #6b7280; line-height: 1.6;">
        If you have any questions, reply to this email or reach out through the support widget in the app.
      </p>
    `),
  });
}

export async function sendContactNotification(data: {
  name: string;
  email: string;
  message: string;
  category: string;
  priority: string;
  subject: string;
  userId?: number;
  ticketId: number;
}): Promise<boolean> {
  const supportEmail = process.env.SUPPORT_EMAIL;
  if (!supportEmail) {
    console.log("[Email] SUPPORT_EMAIL not set — skipping contact notification.");
    return false;
  }

  return sendMail({
    to: supportEmail,
    subject: `[Nivel Support #${data.ticketId}] ${data.subject}`,
    replyTo: data.email || undefined,
    html: emailWrapper(`
      <h2 style="font-size: 20px; color: #1a1a2e; margin-bottom: 16px;">New Support Request #${data.ticketId}</h2>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-weight: 600; color: #6b7280; width: 100px;">From</td>
          <td style="padding: 8px 12px;">${data.name || "Not provided"}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-weight: 600; color: #6b7280;">Email</td>
          <td style="padding: 8px 12px;">${data.email || "Not provided"}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-weight: 600; color: #6b7280;">User ID</td>
          <td style="padding: 8px 12px;">${data.userId ?? "Guest"}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-weight: 600; color: #6b7280;">Category</td>
          <td style="padding: 8px 12px;">${data.category}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 8px 12px; font-weight: 600; color: #6b7280;">Priority</td>
          <td style="padding: 8px 12px; text-transform: uppercase; font-weight: 600; color: ${data.priority === "urgent" ? "#dc2626" : data.priority === "high" ? "#ea580c" : "#374151"};">${data.priority}</td>
        </tr>
      </table>
      <div style="margin-top: 20px; padding: 16px; background: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb;">
        <p style="font-size: 13px; font-weight: 600; color: #6b7280; margin: 0 0 8px;">Message:</p>
        <p style="font-size: 14px; line-height: 1.6; color: #374151; margin: 0; white-space: pre-wrap;">${data.message}</p>
      </div>
    `),
  });
}

export async function sendPasswordResetEmail(name: string, email: string, resetToken: string): Promise<boolean> {
  const firstName = name.split(" ")[0] || name;
  const resetUrl = `https://nivelpm.app/reset-password?token=${resetToken}`;

  return sendMail({
    to: email,
    subject: "Reset Your Nivel Password",
    html: emailWrapper(`
      <h2 style="font-size: 20px; margin-bottom: 16px;">Password Reset Request</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #374151;">
        Hi ${firstName}, we received a request to reset your password. Click the button below to choose a new password:
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${resetUrl}"
           style="display: inline-block; background-color: #1e3a8a; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
          Reset Password
        </a>
      </div>
      <p style="font-size: 14px; color: #6b7280; line-height: 1.6;">
        This link expires in 15 minutes. If you didn't request this, you can safely ignore this email.
      </p>
    `),
  });
}

export async function sendAccountDeletedEmail(name: string, email: string): Promise<boolean> {
  const firstName = name.split(" ")[0] || name;

  return sendMail({
    to: email,
    subject: "Your Nivel Account Has Been Deleted",
    html: emailWrapper(`
      <h2 style="font-size: 20px; margin-bottom: 16px;">Account Deleted</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #374151;">
        Hi ${firstName}, this confirms that your Nivel account and all associated data have been permanently deleted as requested.
      </p>
      <div style="margin: 24px 0; padding: 16px; background: #fef3c7; border-radius: 8px; border: 1px solid #fbbf24;">
        <p style="font-size: 14px; color: #92400e; margin: 0; line-height: 1.5;">
          <strong>What was deleted:</strong> Your profile, projects, tasks, progress history, and all related data. This action cannot be undone.
        </p>
      </div>
      <p style="font-size: 14px; color: #6b7280; line-height: 1.6;">
        If you didn't request this deletion, or if you believe this was done in error, please contact us immediately by replying to this email.
      </p>
      <p style="font-size: 14px; color: #6b7280; line-height: 1.6;">
        You're always welcome to create a new account at <a href="https://nivelpm.app/register" style="color: #1e3a8a; text-decoration: underline;">nivelpm.app</a>.
      </p>
    `),
  });
}
