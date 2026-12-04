const { connectDB } = require('../config/db');
const store = require('../services/store');
const { createApp } = require('../server');

let initialized = false;
let initPromise = null;

async function ensureInitialized() {
  if (initialized) return;
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await store.seedDefaultUsers();
      initialized = true;
    })();
  }
  await initPromise;
}

const app = createApp();

module.exports = async (req, res) => {
  await ensureInitialized();
  return app(req, res);
};
