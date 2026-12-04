require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { connectDB, isMongoConnected } = require('./config/db');
const store = require('./services/store');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const adminRoutes = require('./routes/adminRoutes');

function getAllowedOrigins() {
  const raw = (process.env.CLIENT_URL || 'http://localhost:3000').trim();
  if (raw === '*') return true;
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes('http://localhost:3000') && !list.includes('http://127.0.0.1:3000')) {
    list.push('http://127.0.0.1:3000');
  }
  return list;
}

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
        console.error('[Init] Initialization warning:', err.message);
      }
    })();
  }
  await initPromise;
}

function createApp({ initOnRequest = false } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  const origin = getAllowedOrigins();

  app.use(helmet());
  app.use(
    cors({
      origin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }
  if (initOnRequest) {
    app.use(async (req, res, next) => {
      await ensureInitialized();
      next();
    });
  }
  app.use('/api', apiLimiter);

  app.get('/', (req, res) => {
    res.json({
      status: 'ok',
      service: 'AI Chatbot Backend',
      health: '/api/health',
    });
  });

  app.get('/api/health', (req, res) => {
    const aiMode = process.env.GROQ_API_KEY
      ? 'groq'
      : process.env.OPENAI_API_KEY
      ? 'openai'
      : 'local-assistant';

    res.json({
      status: 'ok',
      storage: isMongoConnected() ? 'mongodb' : 'local-json',
      aiMode,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  await connectDB();
  await store.seedDefaultUsers();

  const app = createApp();
  const server = http.createServer(app);

  const { Server } = require('socket.io');
  const { registerChatSocket } = require('./socket/chatSocket');
  const origin = getAllowedOrigins();
  const io = new Server(server, {
    cors: {
      origin,
      credentials: true,
    },
  });

  registerChatSocket(io);

  const port = Number(process.env.PORT) || 5000;
  server.listen(port, () => {
    console.log(`[Server] AI Chatbot backend running on http://localhost:${port}`);
  });

  return { app, server, io };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  });
}

const vercelApp = createApp({ initOnRequest: true });
vercelApp.createApp = createApp;
vercelApp.startServer = startServer;

module.exports = vercelApp;
