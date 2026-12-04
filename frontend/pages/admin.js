import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  ArrowLeft,
  Users,
  MessageSquare,
  Zap,
  Clock,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../utils/authContext';
import { adminApi } from '../services/api';

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(true);

  const loadAnalytics = async () => {
    setFetching(true);
    setError('');
    try {
      const res = await adminApi.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'admin') {
        router.replace('/');
      } else {
        loadAnalytics();
      }
    }
  }, [loading, user, router]);

  if (loading || !user || user.role !== 'admin') return null;

  const summary = data?.summary || {};

  return (
    <>
      <Head>
        <title>Admin Analytics — AI Chatbot</title>
      </Head>
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
        <Navbar />
        <main className="max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Chat
              </Link>
              <h1 className="text-xl font-bold">Admin Panel & Analytics</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Storage mode: <span className="font-mono">{data?.storageMode || '...'}</span>
              </p>
            </div>
            <button
              onClick={loadAnalytics}
              disabled={fetching}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-indigo-500 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
              {error}
            </div>
          )}

          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Total Users</span>
                <Users className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-bold">{summary.totalUsers ?? 0}</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Conversations / Msgs</span>
                <MessageSquare className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-bold">
                {summary.totalConversations ?? 0}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {summary.totalMessages ?? 0}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Avg AI Latency</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold">{summary.avgLatencyMs ?? 0} ms</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                <span>Cache Hit & Ratings</span>
                <Zap className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold">{summary.cacheHitRate ?? 0}%</span>
                <span className="text-xs text-emerald-500 flex items-center gap-0.5">
                  <ThumbsUp className="w-3.5 h-3.5" /> {summary.positiveRatings ?? 0}
                </span>
                <span className="text-xs text-rose-500 flex items-center gap-0.5">
                  <ThumbsDown className="w-3.5 h-3.5" /> {summary.negativeRatings ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Users */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold mb-4">Recent User Activity</h2>
              <div className="space-y-2.5">
                {(data?.recentUsers || []).map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                  >
                    <div>
                      <div className="font-medium">
                        {u.name}{' '}
                        <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500 uppercase">
                          {u.role}
                        </span>
                      </div>
                      <div className="text-slate-400">{u.email}</div>
                    </div>
                    <div className="text-slate-400 text-[11px]">
                      {new Date(u.lastActiveAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Category Breakdown & Feedback */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
              <div>
                <h2 className="text-sm font-semibold mb-3">Conversations by Category</h2>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(data?.categoryCounts || {}).map(([cat, count]) => (
                    <div
                      key={cat}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs"
                    >
                      <span className="capitalize font-medium">{cat}</span>
                      <span className="font-bold text-indigo-500">{count}</span>
                    </div>
                  ))}
                  {Object.keys(data?.categoryCounts || {}).length === 0 && (
                    <p className="text-xs text-slate-400 col-span-2">No conversations yet.</p>
                  )}
                </div>
              </div>

              <div>
                <h2 className="text-sm font-semibold mb-3">Recent Response Ratings</h2>
                <div className="space-y-2">
                  {(data?.recentFeedback || []).map((fb) => (
                    <div
                      key={fb.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs flex items-start gap-2"
                    >
                      {fb.rating === 'up' ? (
                        <ThumbsUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <ThumbsDown className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      <span className="text-slate-600 dark:text-slate-300 line-clamp-2">
                        {fb.contentPreview}
                      </span>
                    </div>
                  ))}
                  {(data?.recentFeedback || []).length === 0 && (
                    <p className="text-xs text-slate-400">No ratings submitted yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
