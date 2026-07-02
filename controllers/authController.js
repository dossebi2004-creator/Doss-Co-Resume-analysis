// server/controllers/authController.js
// -----------------------------------------------------------------------
// Handles the actual logic for signup and login.
// Routes (auth.js) just call these functions — keeps routes clean.
// -----------------------------------------------------------------------
const crypto = require('crypto');
const { sendResetPasswordEmail } = require('../services/emailService');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// --- Helper: creates a signed JWT token containing the user's id and role ---
// This token is what the frontend stores and sends back on future requests
// to prove "I am logged in as this user."
function generateToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role }, // data embedded inside the token
    process.env.JWT_SECRET,             // secret key from .env — keeps tokens un-forgeable
    { expiresIn: '7d' }                 // token auto-expires after 7 days
  );
}

// --- SIGNUP: POST /api/auth/signup ------------------------------------------
async function signup(req, res) {
  try {
    const { name, email, password } = req.body;

    // --- Basic validation ---
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are all required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      });
    }

    // --- Check if this email is already registered ---
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    // --- Create the user ---
    // Note: we pass the PLAIN password here — the pre('save') hook in
    // User.js automatically hashes it before it touches the database.
    const user = await User.create({ name, email, password });

    // --- Generate a token so the user is logged in immediately after signup ---
    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('❌ Signup failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Signup failed. Please try again.',
      error: error.message,
    });
  }
}

// --- LOGIN: POST /api/auth/login --------------------------------------------
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    // We need .select('+password') because the schema hides password by
    // default (select: false) — but we need it here to compare hashes.
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    // Same generic error for "no such user" and "wrong password" —
    // this avoids revealing which one it was to a potential attacker.
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('❌ Login failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.',
      error: error.message,
    });
  }
}
async function getMe(req, res) {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('❌ getMe failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not fetch profile.',
      error: error.message,
    });
  }
}
// --- FORGOT PASSWORD: POST /api/auth/forgot-password -----------------------
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // Same response whether the user exists or not — prevents attackers
    // from using this endpoint to check which emails are registered.
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset link has been sent.',
      });
    }

    // Generate a random, hard-to-guess token
    const rawToken = crypto.randomBytes(32).toString('hex');

    // Store a HASHED version in the DB (never the raw token) — same idea
    // as password hashing, so a leaked database doesn't leak usable tokens.
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpiry = Date.now() + 15 * 60 * 1000; // 15 minutes from now
    await user.save();

    // The RAW token goes in the email link — only the user who receives
    // the email ever sees it.
    const resetLink = `http://localhost:3000/reset-password/${rawToken}`;

    await sendResetPasswordEmail(user.email, user.name, resetLink);

    return res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a reset link has been sent.',
    });
  } catch (error) {
    console.error('❌ forgotPassword failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong. Please try again.',
      error: error.message,
    });
  }
}

// --- RESET PASSWORD: POST /api/auth/reset-password/:token ------------------
async function resetPassword(req, res) {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      });
    }

    // Hash the incoming token the same way we hashed it when storing it,
    // so we can find a matching user.
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpiry: { $gt: Date.now() }, // must not be expired
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'This reset link is invalid or has expired.',
      });
    }

    // Setting user.password triggers the pre('save') hook in User.js,
    // which automatically hashes it before saving.
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiry = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. You can now log in.',
    });
  } catch (error) {
    console.error('❌ resetPassword failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong. Please try again.',
      error: error.message,
    });
  }
}
module.exports = { signup, login, getMe, forgotPassword, resetPassword };
