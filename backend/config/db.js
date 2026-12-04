const mongoose = require('mongoose');

let mongoConnected = false;

/**
 * Connect to MongoDB if MONGODB_URI is configured.
 * Falls back cleanly to local JSON persistence when MongoDB is unavailable.
 */
async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    mongoConnected = false;
    console.log('[DB] MONGODB_URI not set — using local file persistence (backend/data/store.json)');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}`);
    return true;
  } catch (err) {
    mongoConnected = false;
    console.warn(`[DB] MongoDB connection failed (${err.message}). Falling back to local file persistence.`);
    return false;
  }
}

function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isMongoConnected };
