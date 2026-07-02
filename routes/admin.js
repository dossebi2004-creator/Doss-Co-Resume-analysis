// server/routes/admin.js
// -----------------------------------------------------------------------
// All admin-only endpoints, protected by BOTH verifyToken (must be
// logged in) AND requireAdmin (must have role: "admin").
//
//   GET    /api/admin/stats            → dashboard summary numbers
//   GET    /api/admin/users            → paginated + searchable user list
//   GET    /api/admin/resumes          → paginated + searchable resume list
//   DELETE /api/admin/users/:id        → delete a user
//   DELETE /api/admin/resumes/:id      → delete a resume
// -----------------------------------------------------------------------

const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Resume = require('../models/Resume');
const { verifyToken, requireAdmin } = require('../middleware/auth');

// Every route below requires the user to be logged in AND an admin.
// Applying it here once means we don't have to repeat it on every route.
router.use(verifyToken, requireAdmin);

// ============================================================
// GET /api/admin/stats
// Returns the summary numbers shown as cards at the top of the dashboard
// ============================================================
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalResumes = await Resume.countDocuments();

    // Count resumes that actually have AI analysis attached
    const totalAnalyses = await Resume.countDocuments({ aiAnalysis: { $ne: null } });

    // --- Average scores ---
    // We pull just the score field from every analyzed resume and
    // average it in JS — simpler to read than a MongoDB aggregation
    // pipeline, and our data size is small enough that this is fine.
    const analyzedResumes = await Resume.find({ aiAnalysis: { $ne: null } })
      .select('aiAnalysis.resumeScore aiAnalysis.atsScore');

    const scores = analyzedResumes
      .map((r) => r.aiAnalysis?.resumeScore)
      .filter((s) => typeof s === 'number');
    const atsScores = analyzedResumes
      .map((r) => r.aiAnalysis?.atsScore)
      .filter((s) => typeof s === 'number');

    const avgResumeScore = scores.length
      ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
      : null;
    const avgAtsScore = atsScores.length
      ? Math.round(atsScores.reduce((sum, s) => sum + s, 0) / atsScores.length)
      : null;

    // --- Recent activity ---
    const recentUploads = await Resume.find({})
      .select('fileName uploadDate versionNumber userId')
      .populate('userId', 'name email') // pulls in the uploader's name/email
      .sort({ uploadDate: -1 })
      .limit(5);

    const recentUsers = await User.find({})
      .select('name email createdAt role')
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalResumes,
        totalAnalyses,
        avgResumeScore,
        avgAtsScore,
        recentUploads,
        recentUsers,
      },
    });
  } catch (error) {
    console.error('❌ Admin stats failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to load dashboard stats.',
    });
  }
});

// ============================================================
// GET /api/admin/users?search=&page=1&limit=10
// Paginated, searchable list of all users
// ============================================================
router.get('/users', async (req, res) => {
  try {
    const search = req.query.search || '';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Case-insensitive partial match on name OR email
    const filter = search
      ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const users = await User.find(filter)
      .select('-password') // never send password hashes to the frontend
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    return res.status(200).json({
      success: true,
      data: users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('❌ Admin fetch users failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to load users.',
    });
  }
});

// ============================================================
// GET /api/admin/resumes?search=&page=1&limit=10
// Paginated, searchable list of all resumes
// ============================================================
router.get('/resumes', async (req, res) => {
  try {
    const search = req.query.search || '';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = search
      ? { fileName: { $regex: search, $options: 'i' } }
      : {};

    const resumes = await Resume.find(filter)
      .select('-resumeText') // heavy field, not needed for the admin table
      .populate('userId', 'name email')
      .sort({ uploadDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Resume.countDocuments(filter);

    return res.status(200).json({
      success: true,
      data: resumes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('❌ Admin fetch resumes failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to load resumes.',
    });
  }
});

// ============================================================
// DELETE /api/admin/users/:id
// ============================================================
router.delete('/users/:id', async (req, res) => {
  try {
    // Safety check: don't let an admin accidentally delete their own account
    if (req.params.id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own admin account.',
      });
    }

    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `User "${deleted.name}" deleted successfully.`,
    });
  } catch (error) {
    console.error('❌ Admin delete user failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete user.',
    });
  }
});

// ============================================================
// DELETE /api/admin/resumes/:id
// ============================================================
router.delete('/resumes/:id', async (req, res) => {
  try {
    const deleted = await Resume.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Resume not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `Resume "${deleted.fileName}" deleted successfully.`,
    });
  } catch (error) {
    console.error('❌ Admin delete resume failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete resume.',
    });
  }
});

module.exports = router;
