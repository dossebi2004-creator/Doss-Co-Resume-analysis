// ============================================================
// server.js — Main Entry Point (Day 4 Update)
// Now connects to MongoDB before starting the server
// ============================================================

// ── NEW: dotenv loads variables from .env file ────────────────
// This MUST be at the very top, before anything uses process.env
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

// ── NEW: import our MongoDB connection function ───────────────
const connectDB = require("./config/db");

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================================
// CONNECT TO MONGODB
// We call this BEFORE starting the server
// ============================================================
connectDB();

// ============================================================
// MIDDLEWARE
// ============================================================
// Allows both your local dev frontend AND your deployed frontend to
// talk to this server. We'll fill in the real Vercel URL once we
// deploy the frontend in a later step.
app.use(cors({
  origin: [
    "http://localhost:3000",
    process.env.CLIENT_URL, // set this in Render's environment variables later
  ],
  methods: ["GET", "POST", "DELETE", "PUT"],
}));

app.use(express.json());
const reportRoutes = require('./routes/report');
app.use('/api', reportRoutes);
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Serve uploaded files statically
// Example: http://localhost:5000/uploads/resume.pdf
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ============================================================
// ROUTES
// ============================================================
const uploadRoute = require("./routes/upload");
app.use("/api", uploadRoute);
const jobMatchRoutes = require('./routes/jobMatch');
app.use('/api/job-match', jobMatchRoutes);
const adminRoutes = require('./routes/admin');
app.use('/api/admin', adminRoutes);
// Health check route
app.get("/", (req, res) => {
  res.json({
    status: "✅ ResumeAI Backend is Running!",
    version: "2.0.0",
    day: "Day 4 — MongoDB Integration",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "❌ Route not found.",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("🔴 Server Error:", err.message);
  res.status(500).json({
    success: false,
    message: err.message || "Internal server error.",
  });
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, () => {
  console.log("===========================================");
  console.log(`✅ ResumeAI Server running on port ${PORT}`);
  console.log(`📡 Upload API: http://localhost:${PORT}/api/upload`);
  console.log(`📋 Resumes API: http://localhost:${PORT}/api/resumes`);
  console.log("===========================================");
});
