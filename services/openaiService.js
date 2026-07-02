// ============================================================
// services/openaiService.js — AI Integration (Day 6)
// Now using Google Gemini (FREE tier) instead of OpenAI
// Reusable function that sends resume text to Gemini
// and returns a structured JSON analysis
//
// NOTE: filename stays "openaiService.js" so upload.js
// doesn't need any import changes — only this file's
// internals changed.
// ============================================================

// Import the official Google Generative AI SDK
const { GoogleGenerativeAI } = require("@google/generative-ai");

// ── CREATE GEMINI CLIENT ────────────────────────────────────────
// This reads the free API key from .env (process.env.GEMINI_API_KEY)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ============================================================
// FUNCTION: analyzeResume
// Takes the extracted resume text (plain string)
// Returns a structured JSON object with the AI's analysis
// ============================================================
async function analyzeResume(resumeText) {

  // Guard: if there's no text to analyze, don't call the API at all
  if (!resumeText || resumeText.trim().length === 0) {
    throw new Error("No resume text provided for analysis.");
  }

  // ── STEP 1: Build the prompt ────────────────────────────────
  // We tell the AI EXACTLY what shape of JSON we want back
  const prompt = `
You are an expert HR recruiter and resume analyst.
Analyze the following resume text and return ONLY a valid JSON object
(no markdown, no code fences like \`\`\`json, no extra explanation text)
with this EXACT structure:

{
  "candidateName": "string - the candidate's full name, or 'Not Found' if missing",
  "summary": "string - a 2-3 sentence professional summary of this candidate",
  "technicalSkills": ["array of strings - technical/hard skills found"],
  "softSkills": ["array of strings - soft skills found or implied"],
  "experienceLevel": "string - one of: Fresher, Junior, Mid-Level, Senior, Expert",
  "education": "string - highest education qualification found",
  "strengths": ["array of strings - 3-5 key strengths of this resume"],
  "missingSkills": ["array of strings - 3-5 skills that would improve this profile for their target roles"],
  "recommendedJobRoles": ["array of strings - 3-5 job titles this candidate is suited for"],
  "resumeScore": 75,
  "improvementSuggestions": ["array of strings - 3-5 specific, actionable suggestions to improve this resume"]
}

IMPORTANT: resumeScore must be a plain NUMBER (0-100), not a string.

Resume Text:
"""
${resumeText}
"""

Return ONLY the JSON object, nothing else. No markdown formatting.
`;

  try {
    // ── STEP 2: Get the Gemini model ─────────────────────────────
    // "gemini-1.5-flash" is fast and free-tier friendly
   const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    // ── STEP 3: Send the prompt and wait for a response ──────────
    const result = await model.generateContent(prompt);
    const response = result.response;
    let rawContent = response.text();

    // ── STEP 4: Clean up the response ─────────────────────────────
    // Gemini sometimes wraps JSON in markdown code fences like
    // ```json ... ``` even when asked not to. We strip those out.
    rawContent = rawContent
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    // ── STEP 5: Parse the JSON string into a real JS object ──────
    const analysis = JSON.parse(rawContent);

    // ── STEP 6: Make sure resumeScore is a number, not a string ──
    if (typeof analysis.resumeScore === "string") {
      analysis.resumeScore = parseInt(analysis.resumeScore, 10) || 0;
    }

    // ── STEP 7: Return the structured analysis ─────────────────────
    return analysis;

  } catch (error) {
    console.error("🔴 Gemini API Error:", error.message);
    throw new Error("Failed to analyze resume with AI: " + error.message);
  }
}

// Export the function so routes can use it
module.exports = analyzeResume;
