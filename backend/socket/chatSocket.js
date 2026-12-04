const { verifyToken } = require('../middleware/auth');
const store = require('../services/store');
const { processUserMessage } = require('../controllers/chatController');

function registerChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyToken(token);
      const user = await store.findUserById(decoded.id);
      if (!user) {
        return next(new Error('Invalid user session'));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);

    socket.on('conversation:join', ({ conversationId }) => {
      if (conversationId) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('message:send', async (payload = {}, ack) => {
      try {
        const { conversationId, content, category } = payload;
        if (!content || typeof content !== 'string' || !content.trim()) {
          const errMsg = 'Message content cannot be empty.';
          if (typeof ack === 'function') ack({ error: errMsg });
          return socket.emit('ai:error', { error: errMsg });
        }

        // Refresh user preferences in case they updated settings recently
        const freshUser = (await store.findUserById(socket.user.id)) || socket.user;

        socket.emit('ai:typing', { isTyping: true, conversationId: conversationId || null });

        const result = await processUserMessage({
          user: freshUser,
          conversationId,
          content,
          category,
        });

        socket.emit('ai:typing', { isTyping: false, conversationId: result.conversation.id });
        io.to(userRoom).emit('message:receive', result);

        if (typeof ack === 'function') {
          ack({ ok: true, ...result });
        }
      } catch (err) {
        socket.emit('ai:typing', { isTyping: false });
        socket.emit('ai:error', { error: err.message || 'Failed to generate AI response' });
        if (typeof ack === 'function') {
          ack({ error: err.message || 'Failed to generate AI response' });
        }
      }
    });
  });
}

module.exports = { registerChatSocket };
