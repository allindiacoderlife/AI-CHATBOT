# Real-Time AI Chatbot Application

A full-stack, real-time AI-powered chatbot built with **Next.js**, **Tailwind CSS**, **Node.js**, **Express.js**, **Socket.io**, and **MongoDB** (with automatic local JSON persistence fallback when MongoDB is not running locally).

---

## Features

- **User Authentication (JWT)**: Sign up, log in, persistent sessions, and role-based access (`user` / `admin`).
- **Real-Time Chat (WebSockets)**: Instant messaging and live typing indicators powered by **Socket.io**, with automatic REST fallback.
- **AI-Powered Responses**: Integrates with **OpenAI GPT** (`OPENAI_API_KEY`) or any OpenAI-compatible endpoint (`OPENAI_BASE_URL`), plus a built-in smart local assistant fallback for out-of-the-box testing.
- **Persistent Chat History**: Conversations and messages stored in MongoDB (Mongoose) or `backend/data/store.json`. Create, search, switch, categorize, and delete chats.
- **User Personalization**: Customize chatbot name, dark/light theme, default conversation category (`casual`, `professional`, `creative`, `technical`), and custom system instructions.
- **Response Ratings & Caching**: Thumbs-up / thumbs-down feedback on AI replies and in-memory response caching for repeated queries.
- **Admin Panel & Analytics**: Monitor total users, conversations, messages, average AI latency, cache hit rate, category breakdown, and recent user activity.
- **Security & Performance**: `helmet`, `cors`, `express-rate-limit`, password hashing (`bcryptjs`), and indexed MongoDB schemas.

---

## Project Architecture

```text
AI-CHATBOT/
├── frontend/                  # Next.js + Tailwind CSS
│   ├── pages/                 # index, login, register, settings, admin
│   ├── components/            # Navbar, Sidebar, ChatWindow, MessageBubble
│   ├── services/              # REST API client (api.js)
│   ├── utils/                 # AuthContext, Socket.io client
│   └── styles/                # Tailwind CSS globals
│
├── backend/                   # Node.js + Express + Socket.io
│   ├── config/                # DB connection (MongoDB + local fallback)
│   ├── models/                # Mongoose schemas (User, Conversation, Message)
│   ├── controllers/           # authController, chatController, adminController
│   ├── routes/                # authRoutes, chatRoutes, adminRoutes
│   ├── middleware/            # JWT auth, rateLimiter, errorHandler
│   ├── services/              # aiService (OpenAI + cache + fallback), store
│   ├── socket/                # Socket.io real-time chat handler
│   ├── tests/                 # Automated API integration tests
│   └── server.js              # Express + Socket.io entrypoint
│
└── package.json               # Root convenience scripts
```

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
- `backend/.env` (already pre-configured for local dev):
  - `PORT=5000`
  - `CLIENT_URL=http://localhost:3000`
  - `JWT_SECRET=...`
  - `MONGODB_URI=` *(leave empty for local JSON persistence, or set your MongoDB / Atlas URI)*
  - `GROQ_API_KEY=` *(recommended — paste your Groq API key for fast Llama/Mixtral responses)*
  - `GROQ_MODEL=openai/gpt-oss-120b`
  - `OPENAI_API_KEY=` *(optional — add your OpenAI key for live GPT responses)*
- `frontend/.env.local`:
  - `NEXT_PUBLIC_API_URL=http://localhost:5000`

### 3. Run Backend & Frontend
In terminal 1:
```bash
npm run dev:backend
```
In terminal 2:
```bash
npm run dev:frontend
```
Open **http://localhost:3000** in your browser.

### Demo Accounts (Seeded Automatically)
- **Demo User**: `demo@chatbot.local` / `Demo@123`
- **Demo Admin**: `admin@chatbot.local` / `Admin@123`

---

## Testing

Run backend integration tests:
```bash
npm run test:backend
```

Build frontend for production:
```bash
npm run build:frontend
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health, storage mode, AI mode |
| `POST` | `/api/auth/register` | Public | Register a new user |
| `POST` | `/api/auth/login` | Public | Log in and receive JWT |
| `GET` | `/api/auth/me` | Bearer | Get current user profile |
| `PUT` | `/api/auth/preferences` | Bearer | Update bot name, theme, category, prompt |
| `GET` | `/api/chat/conversations` | Bearer | List user conversations |
| `POST` | `/api/chat/conversations` | Bearer | Create a new conversation |
| `GET` | `/api/chat/conversations/:id` | Bearer | Get conversation & messages |
| `PATCH` | `/api/chat/conversations/:id` | Bearer | Update title or category |
| `DELETE` | `/api/chat/conversations/:id` | Bearer | Delete conversation & messages |
| `POST` | `/api/chat/send` | Bearer | Send message & get AI response |
| `POST` | `/api/chat/messages/:id/rate` | Bearer | Rate an AI message (`up` / `down`) |
| `GET` | `/api/admin/analytics` | Admin | Usage, latency, cache & feedback stats |

---

## Deployment (Vercel — Backend & Frontend)

Both `backend/` and `frontend/` are pre-configured for Vercel (`backend/vercel.json`, `backend/api/index.js`, `frontend/vercel.json`).

### 1. Deploy Backend on Vercel
1. Create a new Vercel project and set **Root Directory** to `backend`.
2. Add Environment Variables in Vercel Project Settings:
   - `MONGODB_URI` — your MongoDB Atlas connection string *(recommended for persistent storage in serverless)*
   - `JWT_SECRET` — a strong random secret
   - `GROQ_API_KEY` — your Groq API key
   - `GROQ_MODEL` — `openai/gpt-oss-120b`
   - `CLIENT_URL` — your deployed frontend URL (e.g., `https://your-chatbot-frontend.vercel.app`)
3. Deploy and copy your backend URL (e.g., `https://your-chatbot-backend.vercel.app`).

### 2. Deploy Frontend on Vercel
1. Create a second Vercel project and set **Root Directory** to `frontend`.
2. Add Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_API_URL` — your deployed backend URL (e.g., `https://your-chatbot-backend.vercel.app`)
   - `NEXT_PUBLIC_ENABLE_SOCKET` — `false` *(uses reliable REST requests on Vercel Serverless; set `true` if hosting backend on Render/Railway with WebSockets)*
3. Deploy! Then ensure the backend's `CLIENT_URL` matches the live frontend URL.
