const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function analyzeJobMatch(resumeText, jobDescription) {
  const prompt = `
You are an expert technical recruiter and ATS analyzer.

Compare the RESUME below against the JOB DESCRIPTION below.

Return ONLY valid JSON (no markdown, no code fences, no explanation text)
in exactly this shape:

{
  "matchScore": 0,
  "atsScore": 0,
  "matchedSkills": [],
  "missingSkills": [],
  "strengths": [],
  "weaknesses": [],
  "recommendedImprovements": [],
  "recommendedCourses": [],
  "recommendedProjects": [],
  "summary": ""
}

RESUME:
"""
${resumeText}
"""

JOB DESCRIPTION:
"""
${jobDescription}
"""
`;

  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  const result = await model.generateContent(prompt);
  const response = result.response;
  let rawContent = response.text();

  rawContent = rawContent
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();

  let analysis;
  try {
    analysis = JSON.parse(rawContent);
  } catch (err) {
    throw new Error(`AI returned invalid JSON. First 300 chars: ${rawContent.slice(0, 300)}`);
  }

  return analysis;
}

module.exports = { analyzeJobMatch };