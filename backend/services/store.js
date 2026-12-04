const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { isMongoConnected } = require('../config/db');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'ai-chatbot-data')
  : path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

function defaultData() {
  return {
    users: [],
    conversations: [],
    messages: [],
  };
}

let memoryStore = null;

function ensureStoreLoaded() {
  if (memoryStore) return memoryStore;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      memoryStore = JSON.parse(raw);
    } else {
      memoryStore = defaultData();
      fs.writeFileSync(STORE_FILE, JSON.stringify(memoryStore, null, 2));
    }
  } catch (err) {
    console.warn('[Store] Failed to load store.json, starting fresh:', err.message);
    memoryStore = defaultData();
  }
  return memoryStore;
}

function persistLocalStore() {
  if (!memoryStore) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(memoryStore, null, 2));
  } catch (err) {
    console.error('[Store] Failed to persist store.json:', err.message);
  }
}

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.id = String(obj._id || obj.id);
  delete obj._id;
  delete obj.__v;
  return obj;
}

async function seedDefaultUsers() {
  const adminEmail = 'admin@chatbot.local';
  const demoEmail = 'demo@chatbot.local';

  const existingAdmin = await findUserByEmail(adminEmail);
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('Admin@123', 10);
    await createUser({
      name: 'Admin User',
      email: adminEmail,
      passwordHash: adminHash,
      role: 'admin',
    });
  }

  const existingDemo = await findUserByEmail(demoEmail);
  if (!existingDemo) {
    const demoHash = await bcrypt.hash('Demo@123', 10);
    await createUser({
      name: 'Demo User',
      email: demoEmail,
      passwordHash: demoHash,
      role: 'user',
    });
  }
}

async function findUserByEmail(email) {
  const normalized = String(email).toLowerCase().trim();
  if (isMongoConnected()) {
    const user = await User.findOne({ email: normalized });
    return normalizeDoc(user);
  }
  const store = ensureStoreLoaded();
  return normalizeDoc(store.users.find((u) => u.email === normalized));
}

async function findUserById(id) {
  if (isMongoConnected()) {
    const user = await User.findById(id).catch(() => null);
    return normalizeDoc(user);
  }
  const store = ensureStoreLoaded();
  return normalizeDoc(store.users.find((u) => u.id === id || u._id === id));
}

async function createUser({ name, email, passwordHash, role = 'user' }) {
  const normalizedEmail = String(email).toLowerCase().trim();
  const now = new Date().toISOString();
  const preferences = {
    botName: 'Nova AI',
    theme: 'dark',
    defaultCategory: 'casual',
    systemPrompt: '',
  };

  if (isMongoConnected()) {
    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      role,
      preferences,
      lastActiveAt: new Date(),
    });
    return normalizeDoc(user);
  }

  const store = ensureStoreLoaded();
  const user = {
    id: newId(),
    name,
    email: normalizedEmail,
    passwordHash,
    role,
    preferences,
    lastActiveAt: now,
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(user);
  persistLocalStore();
  return normalizeDoc(user);
}

async function updateUserPreferences(userId, updates) {
  if (isMongoConnected()) {
    const user = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          'preferences.botName': updates.botName,
          'preferences.theme': updates.theme,
          'preferences.defaultCategory': updates.defaultCategory,
          'preferences.systemPrompt': updates.systemPrompt,
          lastActiveAt: new Date(),
        },
      },
      { new: true }
    );
    return normalizeDoc(user);
  }

  const store = ensureStoreLoaded();
  const idx = store.users.findIndex((u) => u.id === userId || u._id === userId);
  if (idx === -1) return null;
  store.users[idx].preferences = {
    ...store.users[idx].preferences,
    ...updates,
  };
  store.users[idx].lastActiveAt = new Date().toISOString();
  store.users[idx].updatedAt = new Date().toISOString();
  persistLocalStore();
  return normalizeDoc(store.users[idx]);
}

async function touchUserActivity(userId) {
  if (isMongoConnected()) {
    await User.findByIdAndUpdate(userId, { $set: { lastActiveAt: new Date() } }).catch(() => {});
    return;
  }
  const store = ensureStoreLoaded();
  const user = store.users.find((u) => u.id === userId || u._id === userId);
  if (user) {
    user.lastActiveAt = new Date().toISOString();
    persistLocalStore();
  }
}

async function createConversation({ userId, title = 'New Conversation', category = 'casual' }) {
  const now = new Date().toISOString();
  if (isMongoConnected()) {
    const conv = await Conversation.create({
      userId,
      title,
      category,
      messageCount: 0,
      lastMessageAt: new Date(),
    });
    return normalizeDoc(conv);
  }

  const store = ensureStoreLoaded();
  const conv = {
    id: newId(),
    userId,
    title,
    category,
    messageCount: 0,
    lastMessageAt: now,
    createdAt: now,
    updatedAt: now,
  };
  store.conversations.push(conv);
  persistLocalStore();
  return normalizeDoc(conv);
}

async function listConversationsByUser(userId) {
  if (isMongoConnected()) {
    const list = await Conversation.find({ userId }).sort({ lastMessageAt: -1 }).limit(100);
    return list.map(normalizeDoc);
  }
  const store = ensureStoreLoaded();
  return store.conversations
    .filter((c) => c.userId === userId)
    .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
    .map(normalizeDoc);
}

async function findConversationById(id) {
  if (isMongoConnected()) {
    const conv = await Conversation.findById(id).catch(() => null);
    return normalizeDoc(conv);
  }
  const store = ensureStoreLoaded();
  return normalizeDoc(store.conversations.find((c) => c.id === id || c._id === id));
}

async function updateConversation(id, updates) {
  if (isMongoConnected()) {
    const conv = await Conversation.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return normalizeDoc(conv);
  }
  const store = ensureStoreLoaded();
  const idx = store.conversations.findIndex((c) => c.id === id || c._id === id);
  if (idx === -1) return null;
  store.conversations[idx] = {
    ...store.conversations[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  persistLocalStore();
  return normalizeDoc(store.conversations[idx]);
}

async function deleteConversation(id) {
  if (isMongoConnected()) {
    await Conversation.findByIdAndDelete(id);
    await Message.deleteMany({ conversationId: id });
    return true;
  }
  const store = ensureStoreLoaded();
  store.conversations = store.conversations.filter((c) => c.id !== id && c._id !== id);
  store.messages = store.messages.filter((m) => m.conversationId !== id);
  persistLocalStore();
  return true;
}

async function createMessage({
  conversationId,
  userId,
  role,
  content,
  model = 'local-assistant',
  latencyMs = 0,
  cached = false,
}) {
  const now = new Date().toISOString();
  if (isMongoConnected()) {
    const msg = await Message.create({
      conversationId,
      userId,
      role,
      content,
      model,
      latencyMs,
      cached,
    });
    await Conversation.findByIdAndUpdate(conversationId, {
      $inc: { messageCount: 1 },
      $set: { lastMessageAt: new Date() },
    });
    return normalizeDoc(msg);
  }

  const store = ensureStoreLoaded();
  const msg = {
    id: newId(),
    conversationId,
    userId,
    role,
    content,
    model,
    latencyMs,
    cached,
    rating: null,
    feedbackNote: '',
    createdAt: now,
    updatedAt: now,
  };
  store.messages.push(msg);

  const conv = store.conversations.find((c) => c.id === conversationId || c._id === conversationId);
  if (conv) {
    conv.messageCount = (conv.messageCount || 0) + 1;
    conv.lastMessageAt = now;
    conv.updatedAt = now;
  }
  persistLocalStore();
  return normalizeDoc(msg);
}

async function listMessagesByConversation(conversationId, limit = 100) {
  if (isMongoConnected()) {
    const list = await Message.find({ conversationId }).sort({ createdAt: 1 }).limit(limit);
    return list.map(normalizeDoc);
  }
  const store = ensureStoreLoaded();
  return store.messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-limit)
    .map(normalizeDoc);
}

async function rateMessage(messageId, userId, { rating, feedbackNote = '' }) {
  if (isMongoConnected()) {
    const msg = await Message.findOneAndUpdate(
      { _id: messageId, userId },
      { $set: { rating, feedbackNote } },
      { new: true }
    );
    return normalizeDoc(msg);
  }
  const store = ensureStoreLoaded();
  const idx = store.messages.findIndex(
    (m) => (m.id === messageId || m._id === messageId) && m.userId === userId
  );
  if (idx === -1) return null;
  store.messages[idx].rating = rating;
  store.messages[idx].feedbackNote = feedbackNote;
  store.messages[idx].updatedAt = new Date().toISOString();
  persistLocalStore();
  return normalizeDoc(store.messages[idx]);
}

async function getAdminAnalytics() {
  let users, conversations, messages;

  if (isMongoConnected()) {
    [users, conversations, messages] = await Promise.all([
      User.find({}, '-passwordHash').sort({ lastActiveAt: -1 }).lean(),
      Conversation.find({}).lean(),
      Message.find({}).sort({ createdAt: -1 }).limit(1000).lean(),
    ]);
    users = users.map(normalizeDoc);
    conversations = conversations.map(normalizeDoc);
    messages = messages.map(normalizeDoc);
  } else {
    const store = ensureStoreLoaded();
    users = store.users.map((u) => {
      const copy = normalizeDoc(u);
      delete copy.passwordHash;
      return copy;
    });
    conversations = store.conversations.map(normalizeDoc);
    messages = store.messages.map(normalizeDoc);
  }

  const aiMessages = messages.filter((m) => m.role === 'assistant');
  const totalLatency = aiMessages.reduce((acc, m) => acc + (m.latencyMs || 0), 0);
  const avgLatencyMs = aiMessages.length ? Math.round(totalLatency / aiMessages.length) : 0;
  const cachedCount = aiMessages.filter((m) => m.cached).length;
  const cacheHitRate = aiMessages.length ? Math.round((cachedCount / aiMessages.length) * 100) : 0;

  const positiveRatings = aiMessages.filter((m) => m.rating === 'up').length;
  const negativeRatings = aiMessages.filter((m) => m.rating === 'down').length;

  const categoryCounts = conversations.reduce((acc, c) => {
    const cat = c.category || 'casual';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  const recentUsers = users
    .slice()
    .sort((a, b) => new Date(b.lastActiveAt) - new Date(a.lastActiveAt))
    .slice(0, 10)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      lastActiveAt: u.lastActiveAt,
      createdAt: u.createdAt,
    }));

  const recentFeedback = aiMessages
    .filter((m) => m.rating)
    .slice(0, 10)
    .map((m) => ({
      id: m.id,
      rating: m.rating,
      feedbackNote: m.feedbackNote,
      contentPreview: m.content.slice(0, 120),
      createdAt: m.createdAt,
    }));

  return {
    summary: {
      totalUsers: users.length,
      totalConversations: conversations.length,
      totalMessages: messages.length,
      totalAiResponses: aiMessages.length,
      avgLatencyMs,
      cacheHitRate,
      positiveRatings,
      negativeRatings,
    },
    categoryCounts,
    recentUsers,
    recentFeedback,
    storageMode: isMongoConnected() ? 'mongodb' : 'local-json',
  };
}

module.exports = {
  seedDefaultUsers,
  findUserByEmail,
  findUserById,
  createUser,
  updateUserPreferences,
  touchUserActivity,
  createConversation,
  listConversationsByUser,
  findConversationById,
  updateConversation,
  deleteConversation,
  createMessage,
  listMessagesByConversation,
  rateMessage,
  getAdminAnalytics,
};
