// ============================================================
// routes/upload.js — Upload API Route (Day 9 Update)
// Handles:
//   POST /api/upload                 → (PROTECTED) save file + extract text + AI analysis + save to MongoDB, tagged with userId + versionNumber
//   GET  /api/resumes                 → fetch ALL uploaded resumes (list view) — unchanged, still public
//   GET  /api/resume/:id              → fetch ONE resume (full details + text + AI analysis)
//   GET  /api/resume/:id/analysis     → fetch ONLY the AI analysis for one resume
//   GET  /api/my-resumes              → (PROTECTED) (NEW Day 9) fetch the logged-in user's resume version history
// ============================================================

const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const Resume = require("../models/Resume");
const extractText = require("../utils/textExtractor");

// AI analysis function (Day 6)
const analyzeResume = require("../services/openaiService");

// ── NEW (Day 9): auth middleware, so we know WHO is uploading ────
const { verifyToken } = require("../middleware/auth");

// ============================================================
// STEP 1: Make sure uploads/ folder exists
// ============================================================
const uploadDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log("📁 Created uploads/ folder");
}

// ============================================================
// STEP 2: Multer Storage Configuration
// ============================================================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, uniqueName);
  },
});

// ============================================================
// STEP 3: File Filter — only PDF, DOC, DOCX
// ============================================================
const fileFilter = function (req, file, cb) {
  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("⚠️ Only PDF, DOC and DOCX files are allowed."), false);
  }
};

// ============================================================
// STEP 4: Create Multer instance
// ============================================================
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

// ── HELPER: format bytes to KB/MB ─────────────────────────────
function formatSize(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

// ============================================================
// POST /api/upload   (NOW PROTECTED — requires login)
// Flow: Verify login → Save File → Extract Text → AI Analysis →
//       Calculate version number → Save to MongoDB → Return JSON
// ============================================================
router.post("/upload", verifyToken, upload.single("resume"), async (req, res) => {

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "⚠️ No file uploaded. Please select a resume.",
      });
    }

    const savedFilePath = path.join(uploadDir, req.file.filename);

    // ── STEP A: Extract text from the file (Day 5) ───────────────
    console.log("🔍 Extracting text from:", req.file.originalname);
    const extractedText = await extractText(savedFilePath, req.file.mimetype);
    console.log(`✅ Extracted ${extractedText.length} characters`);

    // ── STEP B: Run AI Analysis (Day 6) ───────────────────────────
    let aiAnalysis = null;

    if (extractedText && extractedText.trim().length > 0) {
      try {
        console.log("🤖 Sending resume to OpenAI for analysis...");
        aiAnalysis = await analyzeResume(extractedText);
        console.log("✅ AI analysis complete. Score:", aiAnalysis.resumeScore);
      } catch (aiError) {
        console.error("🔴 AI Analysis failed (continuing without it):", aiError.message);
        aiAnalysis = null;
      }
    } else {
      console.log("⚠️ Skipping AI analysis — no text was extracted.");
    }

    // ── STEP C (NEW Day 9): Work out this user's next version number ──
    // req.user.id comes from the JWT — set by verifyToken middleware.
    // We count how many resumes this user already has, and add 1.
    const existingCount = await Resume.countDocuments({ userId: req.user.id });
    const versionNumber = existingCount + 1;

    // ── STEP D: Build the document to save in MongoDB ──────────────
    const newResume = new Resume({
      userId:        req.user.id,      // ← NEW: who this belongs to
      versionNumber: versionNumber,     // ← NEW: v1, v2, v3...
      fileName:      req.file.originalname,
      fileType:      req.file.mimetype,
      fileSize:      formatSize(req.file.size),
      filePath:      `/uploads/${req.file.filename}`,
      resumeText:    extractedText,
      aiAnalysis:    aiAnalysis,
    });

    // ── STEP E: Save to MongoDB ──────────────────────────────────
    const savedResume = await newResume.save();
    console.log(`✅ Saved to MongoDB: ${savedResume.fileName} (v${savedResume.versionNumber})`);

    // ── STEP F: Send back JSON response ───────────────────────────
    return res.status(201).json({
      success:       true,
      message:       `Resume Uploaded Successfully ✅ (Version ${versionNumber})`,
      extractedText: savedResume.resumeText,
      aiAnalysis:    savedResume.aiAnalysis,
      data:          savedResume,
    });

  } catch (error) {
    console.error("🔴 Upload Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to process resume. Please try again.",
    });
  }
});

// ============================================================
// GET /api/resumes   (unchanged — still public, lists everything)
// ============================================================
router.get("/resumes", async (req, res) => {
  try {
    const resumes = await Resume.find({})
      .select("-resumeText -aiAnalysis")
      .sort({ uploadDate: -1 });

    return res.status(200).json({
      success: true,
      count:   resumes.length,
      data:    resumes,
    });

  } catch (error) {
    console.error("🔴 Fetch Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch resumes.",
    });
  }
});

// ============================================================
// GET /api/my-resumes   (NEW Day 9 — PROTECTED)
// Returns ONLY the logged-in user's resumes, oldest → newest,
// so the frontend can render a version timeline (v1, v2, v3...)
// ============================================================
router.get("/my-resumes", verifyToken, async (req, res) => {
  try {
    const resumes = await Resume.find({ userId: req.user.id })
      .select("-resumeText") // keep the AI analysis, drop the raw text (heavy)
      .sort({ versionNumber: 1 }); // oldest version first

    return res.status(200).json({
      success: true,
      count:   resumes.length,
      data:    resumes,
    });

  } catch (error) {
    console.error("🔴 Fetch My Resumes Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch your resume history.",
    });
  }
});

// ============================================================
// GET /api/resume/:id
// Returns ONE resume — including extracted text AND aiAnalysis
// ============================================================
router.get("/resume/:id", async (req, res) => {
  try {
    const resumeId = req.params.id;
    const resume = await Resume.findById(resumeId);

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "❌ Resume not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data:    resume,
    });

  } catch (error) {
    console.error("🔴 Fetch Single Resume Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch resume. Invalid ID.",
    });
  }
});

// ============================================================
// GET /api/resume/:id/analysis
// Returns ONLY the AI analysis portion for one resume
// ============================================================
router.get("/resume/:id/analysis", async (req, res) => {
  try {
    const resumeId = req.params.id;

    const resume = await Resume.findById(resumeId).select(
      "fileName fileType aiAnalysis uploadDate"
    );

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "❌ Resume not found.",
      });
    }

    if (!resume.aiAnalysis) {
      return res.status(404).json({
        success: false,
        message: "⚠️ No AI analysis available for this resume yet.",
      });
    }

    return res.status(200).json({
      success:  true,
      fileName: resume.fileName,
      data:     resume.aiAnalysis,
    });

  } catch (error) {
    console.error("🔴 Fetch Analysis Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch AI analysis. Invalid ID.",
    });
  }
});

// ============================================================
// ERROR HANDLER — catches Multer errors (file type/size)
// ============================================================
router.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "⚠️ File too large. Maximum size is 5MB.",
    });
  }
  if (err.message) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
  return res.status(500).json({
    success: false,
    message: "❌ Something went wrong. Please try again.",
  });
});

module.exports = router;