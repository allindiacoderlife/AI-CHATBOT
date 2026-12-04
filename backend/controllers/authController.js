const bcrypt = require('bcryptjs');
const store = require('../services/store');
const { signToken } = require('../middleware/auth');

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    preferences: user.preferences,
    lastActiveAt: user.lastActiveAt,
    createdAt: user.createdAt,
  };
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await store.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await store.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: 'user',
    });

    const token = signToken(user);
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await store.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    await store.touchUserActivity(user.id);
    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ user: sanitizeUser(req.user) });
}

async function updatePreferences(req, res, next) {
  try {
    const { botName, theme, defaultCategory, systemPrompt } = req.body || {};
    const validThemes = ['dark', 'light'];
    const validCategories = ['casual', 'professional', 'creative', 'technical'];

    const updates = {
      botName:
        typeof botName === 'string' && botName.trim()
          ? botName.trim().slice(0, 40)
          : req.user.preferences?.botName || 'Nova AI',
      theme: validThemes.includes(theme)
        ? theme
        : req.user.preferences?.theme || 'dark',
      defaultCategory: validCategories.includes(defaultCategory)
        ? defaultCategory
        : req.user.preferences?.defaultCategory || 'casual',
      systemPrompt:
        typeof systemPrompt === 'string'
          ? systemPrompt.trim().slice(0, 500)
          : req.user.preferences?.systemPrompt || '',
    };

    const updated = await store.updateUserPreferences(req.user.id, updates);
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, me, updatePreferences };
