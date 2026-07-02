// server/models/User.js
// -----------------------------------------------------------------------
// Stores each registered user: name, email, hashed password, and role.
// We NEVER store the plain password — only its bcrypt hash.
// -----------------------------------------------------------------------

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },

  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true, // MongoDB will reject duplicate emails at the DB level
    lowercase: true,
    trim: true,
  },

  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false, // by default, password is excluded from query results
  },

  role: {
    type: String,
    enum: ['user', 'admin'], // only these two values are allowed
    default: 'user',
  },

  profilePicture: {
    type: String, // will store a URL/path once we add uploads later
    default: '',
  },
resetPasswordToken: {
    type: String,
    default: undefined,
  },

  resetPasswordExpiry: {
    type: Date,
    default: undefined,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// --- Middleware: runs automatically before every save() -------------------
// If the password field was changed (e.g. on signup, or during a future
// "change password" feature), hash it before storing it in MongoDB.
userSchema.pre('save', async function (next) {
  // `this` refers to the user document being saved
  if (!this.isModified('password')) {
    return next(); // password unchanged — skip re-hashing
  }

  // 10 = "salt rounds" — a good balance of security and speed for this scale
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// --- Instance method: compares a plain password against the stored hash ---
// Used during login to check if the entered password is correct.
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
