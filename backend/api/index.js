const express = require('express');
const { connectDB } = require('../config/db');
const store = require('../services/store');
const { createApp } = require('../server');

let initialized = false;
let initPromise = null;

async function ensureInitialized() {
  if (initialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        await connectDB();
        await store.seedDefaultUsers();
        initialized = true;
      } catch (err) {
        initPromise = null;
        console.error('[Vercel Init] Initialization warning:', err.message);
      }
    })();
  }
  await initPromise;
}

const wrapper = express();
const app = createApp();

wrapper.use(async (req, res, next) => {
  await ensureInitialized();
  next();
});
wrapper.use(app);

module.exports = wrapper;
