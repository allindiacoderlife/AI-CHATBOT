import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Bot,
  Menu,
  Moon,
  Sun,
  Settings,
  ShieldCheck,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../utils/authContext';

export default function Navbar({ onToggleSidebar, socketConnected = false }) {
  const { user, logout, updatePreferences } = useAuth();
  const router = useRouter();
  const theme = user?.preferences?.theme || 'dark';
  const botName = user?.preferences?.botName || 'Nova AI';

  const handleToggleTheme = async () => {
    if (!user) return;
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    try {
      await updatePreferences({ theme: nextTheme });
    } catch (err) {
      console.error('Theme toggle failed:', err);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/90 backdrop-blur px-4 flex items-center justify-between shrink-0 z-20">
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white leading-tight">
              {botName}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              {socketConnected ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-500" />
                  <span>Live WebSocket</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-500" />
                  <span>REST Fallback</span>
                </>
              )}
            </div>
          </div>
        </Link>
      </div>

      {user && (
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={handleToggleTheme}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user.role === 'admin' && (
            <Link
              href="/admin"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                router.pathname === '/admin'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          <Link
            href="/settings"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              router.pathname === '/settings'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Settings</span>
          </Link>

          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
            <div className="w-7 h-7 rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-xs font-bold">
              {user.name?.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
              {user.name}
            </span>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 rounded-lg text-slate-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </header>
  );
}
