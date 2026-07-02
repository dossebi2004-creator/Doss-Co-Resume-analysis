// ============================================================
// config/db.js — MongoDB Connection Setup
// This file connects our Express server to MongoDB using Mongoose
// ============================================================

// 'mongoose' is a library that makes it easy to work with MongoDB
// It lets us define schemas (data structure) and models (functions to use them)
const mongoose = require("mongoose");

// ── FUNCTION: connectDB ───────────────────────────────────────
// This function connects to MongoDB using the URL stored in .env
// We use 'async' because connecting to a database takes time
async function connectDB() {
  try {
    // mongoose.connect() returns a Promise — we 'await' it to pause
    // until the connection succeeds or fails
    // process.env.MONGO_URI reads the connection string from .env file
    const conn = await mongoose.connect(process.env.MONGO_URI);

    // If successful, print the database host we connected to
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

  } catch (error) {
    // If connection fails, print the error
    console.error(`🔴 MongoDB Connection Error: ${error.message}`);

    // Stop the entire server if database connection fails
    // (no point running an app that can't save data)
    process.exit(1);
  }
}

// Export the function so server.js can call it
module.exports = connectDB;
