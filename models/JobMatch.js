const mongoose = require('mongoose');

const jobMatchSchema = new mongoose.Schema({
  resumeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resume',
    required: true,
  },
  jobDescription: { type: String, required: true },
  matchScore: { type: Number, default: 0, min: 0, max: 100 },
  atsScore: { type: Number, default: 0, min: 0, max: 100 },
  matchedSkills: { type: [String], default: [] },
  missingSkills: { type: [String], default: [] },
  strengths: { type: [String], default: [] },
  weaknesses: { type: [String], default: [] },
  recommendations: {
    improvements: { type: [String], default: [] },
    courses: { type: [String], default: [] },
    projects: { type: [String], default: [] },
  },
  summary: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('JobMatch', jobMatchSchema);