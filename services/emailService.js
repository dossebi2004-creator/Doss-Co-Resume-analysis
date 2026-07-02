// server/services/emailService.js
// -----------------------------------------------------------------------
// Reusable email sender using Nodemailer + Gmail (App Password).
// -----------------------------------------------------------------------

const nodemailer = require('nodemailer');

// --- Create a reusable "transporter" (the thing that actually sends mail) --
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// --- Sends the "reset your password" email ---------------------------------
async function sendResetPasswordEmail(toEmail, userName, resetLink) {
  const mailOptions = {
    from: `"DOSS&CO Resume Analysis" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Reset Your Password — DOSS&CO Resume Analysis',
    html: `
      <div style="font-family: Poppins, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #0B2341;">Password Reset Request</h2>
        <p>Hi ${userName},</p>
        <p>We received a request to reset your password. Click the button below to choose a new one. This link expires in 15 minutes.</p>
        <a href="${resetLink}"
           style="display: inline-block; background-color: #0B2341; color: #ffffff;
                  padding: 12px 24px; border-radius: 6px; text-decoration: none;
                  font-weight: 600; margin: 16px 0;">
          Reset Password
        </a>
        <p style="color: #555;">If you didn't request this, you can safely ignore this email — your password will remain unchanged.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
        <p style="color: #999; font-size: 12px;">DOSS&CO Resume Analysis</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}

// --- NEW (Day 11): Sends a resume analysis PDF as an email attachment ------
// pdfBuffer is the in-memory PDF built by pdfService.generateResumeReportBuffer()
async function sendResumeReportEmail(toEmail, fileName, resumeScore, pdfBuffer) {
  const scoreText = resumeScore !== null && resumeScore !== undefined
    ? `${resumeScore}%`
    : 'N/A';

  const mailOptions = {
    from: `"DOSS&CO Resume Analysis" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `Your Resume Analysis Report — ${fileName}`,
    html: `
      <div style="font-family: Poppins, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #0B2341;">Your Resume Report is Ready 📄</h2>
        <p>Hi there,</p>
        <p>Attached is the AI-generated analysis report for <strong>${fileName}</strong>.</p>
        <div style="background-color: #F8FAFC; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; color: #0B2341; font-weight: 600; font-size: 18px;">
            Resume Score: ${scoreText}
          </p>
        </div>
        <p style="color: #555;">Open the attached PDF for the full breakdown — skills, strengths, and recommended improvements.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
        <p style="color: #999; font-size: 12px;">DOSS&CO Resume Analysis</p>
      </div>
    `,
    // Attaches the PDF buffer directly — no need to save it to disk first
    attachments: [
      {
        filename: `${fileName.replace(/\.[^/.]+$/, '')}_Report.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  };

  await transporter.sendMail(mailOptions);
}

module.exports = { sendResetPasswordEmail, sendResumeReportEmail };
