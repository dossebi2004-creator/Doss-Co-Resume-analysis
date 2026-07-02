// server/routes/jobMatch.js
const express = require('express');
const router = express.Router();

const Resume = require('../models/Resume');
const JobMatch = require('../models/JobMatch');
const { analyzeJobMatch } = require('../services/jobMatchService');

router.post('/', async (req, res) => {
  try {
    const { resumeId, jobDescription } = req.body;

    if (!resumeId || !jobDescription) {
      return res.status(400).json({
        success: false,
        message: 'resumeId and jobDescription are both required.',
      });
    }

    if (jobDescription.trim().length < 30) {
      return res.status(400).json({
        success: false,
        message: 'Job description is too short to analyze meaningfully.',
      });
    }

    const resume = await Resume.findById(resumeId);
    if (!resume) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found for the given resumeId.',
      });
    }

    const resumeText = resume.resumeText || resume.extractedText || resume.text;
    if (!resumeText) {
      return res.status(422).json({
        success: false,
        message: 'This resume has no extracted text saved. Re-upload it first.',
      });
    }

    console.log('🤖 Comparing resume with job description...');
    const analysis = await analyzeJobMatch(resumeText, jobDescription);

    const jobMatch = new JobMatch({
      resumeId,
      jobDescription,
      matchScore: analysis.matchScore,
      atsScore: analysis.atsScore,
      matchedSkills: analysis.matchedSkills,
      missingSkills: analysis.missingSkills,
      strengths: analysis.strengths,
      weaknesses: analysis.weaknesses,
      recommendations: {
        improvements: analysis.recommendedImprovements,
        courses: analysis.recommendedCourses,
        projects: analysis.recommendedProjects,
      },
      summary: analysis.summary,
    });

    await jobMatch.save();
    console.log('✅ Job match saved to MongoDB:', jobMatch._id);

    return res.status(200).json({
      success: true,
      data: jobMatch,
    });
  } catch (error) {
    console.error('❌ Job match analysis failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Job match analysis failed. Please try again.',
      error: error.message,
    });
  }
});

module.exports = router;