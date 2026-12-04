const OpenAI = require('openai');

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 200;
const responseCache = new Map();

const CATEGORY_SYSTEM_PROMPTS = {
  casual: 'You are a friendly, helpful, and conversational AI assistant.',
  professional: 'You are a concise, polished, and professional business assistant.',
  creative: 'You are an imaginative, expressive, and inspiring creative writing partner.',
  technical: 'You are a senior software engineer and technical architect. Provide accurate, well-structured answers with code examples when helpful.',
};

function getCacheKey({ message, category, systemPrompt }) {
  return `${category}::${systemPrompt || ''}::${message.trim().toLowerCase()}`;
}

function getCachedResponse(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedResponse(key, data) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, { ...data, timestamp: Date.now() });
}

function buildLocalFallbackResponse({ message, botName, category, history = [] }) {
  const text = message.trim();
  const lower = text.toLowerCase();

  if (/^(hi|hello|hey|good morning|good evening|greetings)\b/.test(lower)) {
    return `Hello! I'm **${botName}**, your ${category} AI assistant. How can I help you today?`;
  }

  if (lower.includes('help') || lower.includes('what can you do')) {
    return [
      `I'm **${botName}** running in **${category}** mode. Here is what I can help with:`,
      '',
      '- **Real-time Q&A** over WebSockets (Socket.io)',
      '- **Code & Technical Guidance** with formatted examples',
      '- **Brainstorming & Writing** in Creative or Professional styles',
      '- **Persistent Chat History** saved across sessions',
      '',
      '_Tip: Add an `OPENAI_API_KEY` in `backend/.env` to connect me to live OpenAI GPT models anytime._',
    ].join('\n');
  }

  if (lower.includes('time') || lower.includes('date')) {
    return `The current server time is **${new Date().toLocaleString()}**.`;
  }

  if (lower.includes('code') || lower.includes('react') || lower.includes('javascript') || lower.includes('next')) {
    return [
      `Here's a clean pattern related to your question about \`${text.slice(0, 60)}\`:`,
      '',
      '```javascript',
      'export async function fetchChatReply(prompt, token) {',
      '  const res = await fetch("/api/chat/send", {',
      '    method: "POST",',
      '    headers: {',
      '      "Content-Type": "application/json",',
      '      Authorization: `Bearer ${token}`,',
      '    },',
      '    body: JSON.stringify({ message: prompt }),',
      '  });',
      '  if (!res.ok) throw new Error("Request failed");',
      '  return res.json();',
      '}',
      '```',
      '',
      `Let me know if you'd like me to expand on any part of this!`,
    ].join('\n');
  }

  const contextNote =
    history.length > 1
      ? ` (continuing our ${history.length}-message conversation)`
      : '';

  return [
    `**[${botName} • ${category} mode${contextNote}]**`,
    '',
    `You asked: _"${text}"_`,
    '',
    `Here is a structured response:`,
    `1. **Key takeaway**: Break the goal into clear, testable steps and validate inputs early.`,
    `2. **Next action**: If you'd like live LLM generation, set \`OPENAI_API_KEY\` in \`backend/.env\` and restart the backend server.`,
    '',
    `Feel free to rate this response with 👍 or 👎 below!`,
  ].join('\n');
}

async function generateAIReply({
  message,
  history = [],
  botName = 'Nova AI',
  category = 'casual',
  customSystemPrompt = '',
  useCache = true,
}) {
  const startTime = Date.now();
  const basePrompt = CATEGORY_SYSTEM_PROMPTS[category] || CATEGORY_SYSTEM_PROMPTS.casual;
  const fullSystemPrompt = [
    `Your name is ${botName}.`,
    basePrompt,
    customSystemPrompt ? `Additional user instructions: ${customSystemPrompt}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Only cache standalone/first-turn or exact prompt matches when history is short
  const cacheKey = getCacheKey({ message, category, systemPrompt: customSystemPrompt });
  if (useCache && history.length <= 2) {
    const cached = getCachedResponse(cacheKey);
    if (cached) {
      return {
        content: cached.content,
        model: cached.model,
        latencyMs: Date.now() - startTime,
        cached: true,
      };
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  const useGroq = Boolean(groqKey);

  const apiKey = useGroq ? groqKey : openaiKey;
  const model = useGroq
    ? (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim()
    : (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const baseURL = useGroq
    ? (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').trim()
    : (process.env.OPENAI_BASE_URL || '').trim();

  if (apiKey) {
    try {
      const client = new OpenAI({
        apiKey,
        ...(baseURL ? { baseURL } : {}),
        timeout: 20000,
      });

      const formattedMessages = [
        { role: 'system', content: fullSystemPrompt },
        ...history.slice(-12).map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
        { role: 'user', content: message },
      ];

      const completion = await client.chat.completions.create({
        model,
        messages: formattedMessages,
        temperature: category === 'creative' ? 0.9 : 0.7,
        max_tokens: 800,
      });

      const content =
        completion.choices?.[0]?.message?.content?.trim() ||
        'I received an empty response from the AI model. Please try again.';

      const result = {
        content,
        model,
        latencyMs: Date.now() - startTime,
        cached: false,
      };

      if (useCache && history.length <= 2) {
        setCachedResponse(cacheKey, result);
      }

      return result;
    } catch (err) {
      console.error('[AI Service] OpenAI API error, falling back to local responder:', err.message);
    }
  }

  // Simulate realistic brief thinking delay only in non-test environments
  if (process.env.NODE_ENV !== 'test') {
    await new Promise((r) => setTimeout(r, 250));
  }

  const content = buildLocalFallbackResponse({
    message,
    botName,
    category,
    history,
  });

  const result = {
    content,
    model: 'local-assistant',
    latencyMs: Date.now() - startTime,
    cached: false,
  };

  if (useCache && history.length <= 2) {
    setCachedResponse(cacheKey, result);
  }

  return result;
}

module.exports = { generateAIReply };
