const mongoose = require('mongoose');

const preferencesSchema = new mongoose.Schema(
  {
    botName: { type: String, default: 'Nova AI', trim: true, maxlength: 40 },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    defaultCategory: {
      type: String,
      enum: ['casual', 'professional', 'creative', 'technical'],
      default: 'casual',
    },
    systemPrompt: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    preferences: { type: preferencesSchema, default: () => ({}) },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
