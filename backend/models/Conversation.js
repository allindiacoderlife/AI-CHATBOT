const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, default: 'New Conversation', trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['casual', 'professional', 'creative', 'technical'],
      default: 'casual',
      index: true,
    },
    messageCount: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

conversationSchema.index({ userId: 1, lastMessageAt: -1 });

module.exports = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
