import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import { useAuth } from '../utils/authContext';
import { chatApi } from '../services/api';
import { getSocket } from '../utils/socket';

export default function HomePage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [category, setCategory] = useState('casual');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user?.preferences?.defaultCategory) {
      setCategory(user.preferences.defaultCategory);
    }
  }, [user?.preferences?.defaultCategory]);

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const res = await chatApi.listConversations();
      setConversations(res.conversations || []);
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Setup Socket.io real-time listeners
  useEffect(() => {
    if (!token) return;
    const socket = getSocket(token);
    if (!socket) return;

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onTyping = (payload) => {
      setIsTyping(Boolean(payload?.isTyping));
    };
    const onError = (payload) => {
      setError(payload?.error || 'Real-time chat error');
      setIsTyping(false);
    };
    const onReceive = (payload) => {
      if (!payload?.conversation) return;
      const { conversation, userMessage, aiMessage } = payload;

      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== conversation.id);
        return [conversation, ...filtered];
      });

      setActiveConvId((currentId) => {
        if (!currentId || currentId === conversation.id) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const next = [...prev];
            if (userMessage && !existingIds.has(userMessage.id)) next.push(userMessage);
            if (aiMessage && !existingIds.has(aiMessage.id)) next.push(aiMessage);
            return next;
          });
          return conversation.id;
        }
        return currentId;
      });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('ai:typing', onTyping);
    socket.on('ai:error', onError);
    socket.on('message:receive', onReceive);

    if (socket.connected) setSocketConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('ai:typing', onTyping);
      socket.off('ai:error', onError);
      socket.off('message:receive', onReceive);
    };
  }, [token]);

  const handleSelectConversation = async (id) => {
    setError('');
    setActiveConvId(id);
    try {
      const res = await chatApi.getConversation(id);
      setMessages(res.messages || []);
      if (res.conversation?.category) {
        setCategory(res.conversation.category);
      }
      const socket = getSocket(token);
      socket?.emit('conversation:join', { conversationId: id });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateNew = () => {
    setError('');
    setActiveConvId(null);
    setMessages([]);
    setCategory(user?.preferences?.defaultCategory || 'casual');
  };

  const handleDeleteConversation = async (id) => {
    try {
      await chatApi.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCategoryChange = async (newCategory) => {
    setCategory(newCategory);
    if (activeConvId) {
      try {
        const res = await chatApi.updateConversation(activeConvId, { category: newCategory });
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConvId ? res.conversation : c))
        );
      } catch {
        // non-fatal
      }
    }
  };

  const handleSendMessage = async (content) => {
    setError('');
    const socket = getSocket(token);

    if (socket && socket.connected) {
      return new Promise((resolve) => {
        socket.emit(
          'message:send',
          { conversationId: activeConvId, content, category },
          (ack) => {
            if (ack?.error) {
              setError(ack.error);
            }
            resolve();
          }
        );
      });
    }

    // REST fallback if socket is disconnected
    try {
      setIsTyping(true);
      const res = await chatApi.sendMessage({
        conversationId: activeConvId,
        content,
        category,
      });
      setActiveConvId(res.conversation.id);
      setConversations((prev) => [
        res.conversation,
        ...prev.filter((c) => c.id !== res.conversation.id),
      ]);
      setMessages((prev) => [...prev, res.userMessage, res.aiMessage]);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsTyping(false);
    }
  };

  const handleRateMessage = async (messageId, rating) => {
    try {
      const res = await chatApi.rateMessage(messageId, { rating });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? res.message : m))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300 text-sm">
        Loading workspace...
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>{user.preferences?.botName || 'Nova AI'} — Real-Time AI Chatbot</title>
      </Head>
      <div className="h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
        <Navbar
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          socketConnected={socketConnected}
        />
        <div className="flex-1 flex min-h-0">
          <Sidebar
            conversations={conversations}
            activeId={activeConvId}
            onSelect={handleSelectConversation}
            onCreateNew={handleCreateNew}
            onDelete={handleDeleteConversation}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />
          <ChatWindow
            messages={messages}
            category={category}
            onCategoryChange={handleCategoryChange}
            onSendMessage={handleSendMessage}
            onRateMessage={handleRateMessage}
            isTyping={isTyping}
            error={error}
            botName={user.preferences?.botName || 'Nova AI'}
          />
        </div>
      </div>
    </>
  );
}
