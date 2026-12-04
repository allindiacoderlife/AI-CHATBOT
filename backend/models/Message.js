const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    model: { type: String, default: 'local-assistant' },
    latencyMs: { type: Number, default: 0 },
    cached: { type: Boolean, default: false },
    rating: { type: String, enum: ['up', 'down', null], default: null },
    feedbackNote: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

module.exports = mongoose.models.Message || mongoose.model('Message', messageSchema);
