import { useState } from 'react';
import {
  Plus,
  MessageSquare,
  Trash2,
  Search,
  X,
} from 'lucide-react';

const CATEGORY_COLORS = {
  casual: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
  professional: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  creative: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300',
  technical: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
};

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onCreateNew,
  onDelete,
  isOpen,
  onClose,
}) {
  const [query, setQuery] = useState('');

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-72 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            onClick={() => {
              onCreateNew();
              onClose?.();
            }}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>

          <button
            onClick={onClose}
            className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
          {filtered.length === 0 ? (
            <div className="text-center py-8 px-4 text-xs text-slate-400">
              {conversations.length === 0
                ? 'No conversations yet. Start chatting!'
                : 'No matching conversations.'}
            </div>
          ) : (
            filtered.map((conv) => {
              const isActive = conv.id === activeId;
              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    onSelect(conv.id);
                    onClose?.();
                  }}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition ${
                    isActive
                      ? 'bg-indigo-600/10 dark:bg-indigo-500/20 border border-indigo-500/30 text-indigo-700 dark:text-indigo-200'
                      : 'hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <MessageSquare className="w-4 h-4 mt-0.5 shrink-0 opacity-70" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{conv.title}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium capitalize ${
                            CATEGORY_COLORS[conv.category] || CATEGORY_COLORS.casual
                          }`}
                        >
                          {conv.category || 'casual'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {conv.messageCount || 0} msgs
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    title="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
