// ============================================================
// utils/textExtractor.js — Text Extraction Helper (Day 5)
// Using pdf-parse v1.1.1 (simple, stable API)
// ============================================================

const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const fs = require("fs");

async function extractText(filePath, fileType) {
  try {
    if (fileType === "application/pdf") {
      const fileBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(fileBuffer);
      return data.text.trim();
    }

    if (
      fileType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value.trim();
    }

    if (fileType === "application/msword") {
      return "⚠️ Text extraction is not supported for .doc files. Please upload .docx or .pdf instead.";
    }

    return "";

  } catch (error) {
    console.error("🔴 Text extraction error:", error.message);
    return "";
  }
}

module.exports = extractText;