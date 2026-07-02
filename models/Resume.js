// ============================================================
// models/Resume.js — Mongoose Schema & Model (Day 9 Update)
// Added: userId (links resume to its owner) and versionNumber
//        (tracks upload order per user, e.g. v1, v2, v3...)
// ============================================================

const mongoose = require("mongoose");

// ── SCHEMA ───────────────────────────────────────────────────
const resumeSchema = new mongoose.Schema(
  {
    // ── NEW (Day 9): links this resume to the user who uploaded it ──
    // Every resume MUST belong to a logged-in user from now on.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // ── NEW (Day 9): which version this is for THIS user ────────
    // First upload = 1, second upload = 2, etc. Calculated in the
    // upload route, not set manually.
    versionNumber: {
      type: Number,
      required: true,
    },

    fileName: {
      type: String,
      required: true,
    },

    fileType: {
      type: String,
      required: true,
    },

    fileSize: {
      type: String,
      required: true,
    },

    filePath: {
      type: String,
      required: true,
    },

    // Extracted text from PDF/DOCX (Day 5)
    resumeText: {
      type: String,
      default: "",
    },

    // AI Analysis result (Day 6)
    // 'Mixed' type means this field can hold ANY JSON shape —
    // perfect for storing the flexible AI-generated object
    // (candidateName, summary, skills arrays, score, etc.)
    aiAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null, // null = analysis hasn't been run yet
    },

    // Date when the resume was uploaded
    uploadDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// ── MODEL ────────────────────────────────────────────────────
const Resume = mongoose.model("Resume", resumeSchema);

module.exports = Resume;
