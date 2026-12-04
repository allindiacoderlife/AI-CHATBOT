const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

function getStoredToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('chatbot_token');
}

async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token || getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload) => apiRequest('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  me: (token) => apiRequest('/api/auth/me', { token }),
  updatePreferences: (payload) =>
    apiRequest('/api/auth/preferences', { method: 'PUT', body: payload }),
};

export const chatApi = {
  listConversations: () => apiRequest('/api/chat/conversations'),
  createConversation: (payload) =>
    apiRequest('/api/chat/conversations', { method: 'POST', body: payload }),
  getConversation: (id) => apiRequest(`/api/chat/conversations/${id}`),
  updateConversation: (id, payload) =>
    apiRequest(`/api/chat/conversations/${id}`, { method: 'PATCH', body: payload }),
  deleteConversation: (id) =>
    apiRequest(`/api/chat/conversations/${id}`, { method: 'DELETE' }),
  sendMessage: (payload) => apiRequest('/api/chat/send', { method: 'POST', body: payload }),
  rateMessage: (id, payload) =>
    apiRequest(`/api/chat/messages/${id}/rate`, { method: 'POST', body: payload }),
};

export const adminApi = {
  getAnalytics: () => apiRequest('/api/admin/analytics'),
};
