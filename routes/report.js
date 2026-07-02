// server/routes/report.js
// -----------------------------------------------------------------------
// Defines:
//   GET  /api/resume/:id/pdf-report    → download the PDF (Day 10)
//   POST /api/resume/:id/email-report  → email the PDF (Day 11, NEW)
// -----------------------------------------------------------------------

const express = require('express');
const router = express.Router();

const Resume = require('../models/Resume');
const { verifyToken } = require('../middleware/auth');
const {
  generateResumeReportStream,
  generateResumeReportBuffer,
} = require('../services/pdfService');
const { sendResumeReportEmail } = require('../services/emailService');

// --- Shared helper: fetch a resume and confirm it belongs to this user ---
async function getOwnedResume(resumeId, userId) {
  const resume = await Resume.findById(resumeId);
  if (!resume) {
    return { error: { status: 404, message: 'Resume not found.' } };
  }
  if (resume.userId && resume.userId.toString() !== userId) {
    return { error: { status: 403, message: 'You do not have permission to access this resume.' } };
  }
  return { resume };
}

// ============================================================
// GET /api/resume/:id/pdf-report — download the PDF (Day 10)
// ============================================================
router.get('/resume/:id/pdf-report', verifyToken, async (req, res) => {
  try {
    const { resume, error } = await getOwnedResume(req.params.id, req.user.id);
    if (error) return res.status(error.status).json({ success: false, message: error.message });

    const safeFileName = (resume.fileName || 'resume').replace(/[^a-z0-9]/gi, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}_Report.pdf"`);

    generateResumeReportStream(resume, res);
  } catch (err) {
    console.error('❌ PDF report generation failed:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate PDF report.',
      error: err.message,
    });
  }
});

// ============================================================
// POST /api/resume/:id/email-report — NEW (Day 11)
// Body: { email: "someone@example.com" }
// ============================================================
router.post('/resume/:id/email-report', verifyToken, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    const { resume, error } = await getOwnedResume(req.params.id, req.user.id);
    if (error) return res.status(error.status).json({ success: false, message: error.message });

    // Build the PDF fully in memory (no temp file needed)
    console.log('📄 Generating PDF for email...');
    const pdfBuffer = await generateResumeReportBuffer(resume);

    // Send it as an attachment
    console.log(`📧 Sending report to ${email}...`);
    const resumeScore = resume.aiAnalysis?.resumeScore ?? null;
    await sendResumeReportEmail(email, resume.fileName, resumeScore, pdfBuffer);

    console.log('✅ Report email sent successfully');
    return res.status(200).json({
      success: true,
      message: `Report sent to ${email} successfully.`,
    });
  } catch (err) {
    console.error('❌ Email report failed:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to send the report email. Please try again.',
      error: err.message,
    });
  }
});

module.exports = router;
