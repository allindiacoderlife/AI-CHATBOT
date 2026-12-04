const store = require('../services/store');
const { generateAIReply } = require('../services/aiService');

const VALID_CATEGORIES = ['casual', 'professional', 'creative', 'technical'];

function deriveTitle(content) {
  const cleaned = String(content || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  return cleaned.length > 48 ? `${cleaned.slice(0, 48)}...` : cleaned;
}

async function listConversations(req, res, next) {
  try {
    const conversations = await store.listConversationsByUser(req.user.id);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

async function createConversation(req, res, next) {
  try {
    const { title, category } = req.body || {};
    const resolvedCategory = VALID_CATEGORIES.includes(category)
      ? category
      : req.user.preferences?.defaultCategory || 'casual';

    const conversation = await store.createConversation({
      userId: req.user.id,
      title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'New Conversation',
      category: resolvedCategory,
    });

    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
}

async function getConversationMessages(req, res, next) {
  try {
    const { id } = req.params;
    const conversation = await store.findConversationById(id);
    if (!conversation || conversation.userId !== req.user.id) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const messages = await store.listMessagesByConversation(id);
    res.json({ conversation, messages });
  } catch (err) {
    next(err);
  }
}

async function updateConversationMeta(req, res, next) {
  try {
    const { id } = req.params;
    const conversation = await store.findConversationById(id);
    if (!conversation || conversation.userId !== req.user.id) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const updates = {};
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      updates.title = req.body.title.trim().slice(0, 120);
    }
    if (VALID_CATEGORIES.includes(req.body?.category)) {
      updates.category = req.body.category;
    }

    const updated = await store.updateConversation(id, updates);
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
}

async function removeConversation(req, res, next) {
  try {
    const { id } = req.params;
    const conversation = await store.findConversationById(id);
    if (!conversation || conversation.userId !== req.user.id) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    await store.deleteConversation(id);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
}

async function processUserMessage({ user, conversationId, content, category }) {
  let conversation = conversationId ? await store.findConversationById(conversationId) : null;

  if (conversation && conversation.userId !== user.id) {
    const err = new Error('Conversation not found.');
    err.statusCode = 404;
    throw err;
  }

  const resolvedCategory = VALID_CATEGORIES.includes(category)
    ? category
    : conversation?.category || user.preferences?.defaultCategory || 'casual';

  if (!conversation) {
    conversation = await store.createConversation({
      userId: user.id,
      title: deriveTitle(content),
      category: resolvedCategory,
    });
  } else if (conversation.title === 'New Conversation' && conversation.messageCount === 0) {
    conversation = await store.updateConversation(conversation.id, {
      title: deriveTitle(content),
      category: resolvedCategory,
    });
  }

  const history = await store.listMessagesByConversation(conversation.id, 20);

  const userMessage = await store.createMessage({
    conversationId: conversation.id,
    userId: user.id,
    role: 'user',
    content: content.trim(),
    model: 'user',
  });

  const aiResult = await generateAIReply({
    message: content.trim(),
    history,
    botName: user.preferences?.botName || 'Nova AI',
    category: resolvedCategory,
    customSystemPrompt: user.preferences?.systemPrompt || '',
  });

  const aiMessage = await store.createMessage({
    conversationId: conversation.id,
    userId: user.id,
    role: 'assistant',
    content: aiResult.content,
    model: aiResult.model,
    latencyMs: aiResult.latencyMs,
    cached: aiResult.cached,
  });

  await store.touchUserActivity(user.id);
  const updatedConversation = await store.findConversationById(conversation.id);

  return {
    conversation: updatedConversation,
    userMessage,
    aiMessage,
  };
}

async function sendMessage(req, res, next) {
  try {
    const { conversationId, content, category } = req.body || {};
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }
    if (content.length > 4000) {
      return res.status(400).json({ error: 'Message exceeds 4000 characters.' });
    }

    const result = await processUserMessage({
      user: req.user,
      conversationId,
      content,
      category,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function rateMessage(req, res, next) {
  try {
    const { id } = req.params;
    const { rating, feedbackNote } = req.body || {};

    if (!['up', 'down', null].includes(rating)) {
      return res.status(400).json({ error: 'Rating must be "up", "down", or null.' });
    }

    const updated = await store.rateMessage(id, req.user.id, {
      rating,
      feedbackNote: typeof feedbackNote === 'string' ? feedbackNote.trim().slice(0, 500) : '',
    });

    if (!updated) {
      return res.status(404).json({ error: 'Message not found.' });
    }

    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listConversations,
  createConversation,
  getConversationMessages,
  updateConversationMeta,
  removeConversation,
  processUserMessage,
  sendMessage,
  rateMessage,
};
