const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { requireAuth } = require('../middleware/auth');
const { chatLimiter } = require('../middleware/rateLimiter');

router.use(requireAuth);

router.get('/conversations', chatController.listConversations);
router.post('/conversations', chatController.createConversation);
router.get('/conversations/:id', chatController.getConversationMessages);
router.patch('/conversations/:id', chatController.updateConversationMeta);
router.delete('/conversations/:id', chatController.removeConversation);

router.post('/send', chatLimiter, chatController.sendMessage);
router.post('/messages/:id/rate', chatController.rateMessage);

module.exports = router;
