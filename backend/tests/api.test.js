process.env.NODE_ENV = 'test';
process.env.PORT = '0';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Server } = require('socket.io');

const { createApp } = require('../server');
const store = require('../services/store');
const { registerChatSocket } = require('../socket/chatSocket');

let server;
let baseUrl;

test.before(async () => {
  await store.seedDefaultUsers();
  const app = createApp();
  server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  registerChatSocket(io);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/health returns ok status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
  assert.ok(['mongodb', 'local-json'].includes(data.storage));
});

test('Auth, Chat, Preferences, Rating, and Admin Analytics end-to-end flow', async () => {
  const uniqueEmail = `user_${Date.now()}@test.local`;

  // 1. Register new user
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test User',
      email: uniqueEmail,
      password: 'Password123',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);
  assert.equal(regData.user.email, uniqueEmail);
  const token = regData.token;

  // 2. Duplicate registration rejected
  const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test User',
      email: uniqueEmail,
      password: 'Password123',
    }),
  });
  assert.equal(dupRes.status, 409);

  // 3. Update user preferences
  const prefRes = await fetch(`${baseUrl}/api/auth/preferences`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      botName: 'Atlas Bot',
      theme: 'light',
      defaultCategory: 'technical',
      systemPrompt: 'Keep answers concise.',
    }),
  });
  assert.equal(prefRes.status, 200);
  const prefData = await prefRes.json();
  assert.equal(prefData.user.preferences.botName, 'Atlas Bot');
  assert.equal(prefData.user.preferences.theme, 'light');

  // 4. Send first chat message (auto-creates conversation)
  const chatRes = await fetch(`${baseUrl}/api/chat/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      content: 'Hello, what can you do?',
      category: 'technical',
    }),
  });
  assert.equal(chatRes.status, 201);
  const chatData = await chatRes.json();
  assert.ok(chatData.conversation.id);
  assert.equal(chatData.userMessage.role, 'user');
  assert.equal(chatData.aiMessage.role, 'assistant');
  assert.ok(chatData.aiMessage.content.includes('Atlas Bot'));

  // 5. Rate AI message
  const rateRes = await fetch(`${baseUrl}/api/chat/messages/${chatData.aiMessage.id}/rate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ rating: 'up', feedbackNote: 'Great reply' }),
  });
  assert.equal(rateRes.status, 200);
  const rateData = await rateRes.json();
  assert.equal(rateData.message.rating, 'up');

  // 6. Fetch conversation history
  const histRes = await fetch(`${baseUrl}/api/chat/conversations/${chatData.conversation.id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(histRes.status, 200);
  const histData = await histRes.json();
  assert.equal(histData.messages.length, 2);

  // 7. Regular user blocked from admin analytics
  const forbiddenRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(forbiddenRes.status, 403);

  // 8. Admin login & analytics check
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@chatbot.local',
      password: 'Admin@123',
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminData = await adminLogin.json();

  const analyticsRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Authorization: `Bearer ${adminData.token}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analytics = await analyticsRes.json();
  assert.ok(analytics.summary.totalUsers >= 2);
  assert.ok(analytics.summary.totalMessages >= 2);

  // 9. Delete conversation
  const delRes = await fetch(`${baseUrl}/api/chat/conversations/${chatData.conversation.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
});
