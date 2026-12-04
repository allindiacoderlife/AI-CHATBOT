import { useState } from 'react';
import {
  Bot,
  User as UserIcon,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  Zap,
} from 'lucide-react';

function renderFormattedText(text) {
  const parts = String(text || '').split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const lines = part.slice(3, -3).split('\n');
      const lang = lines[0]?.trim();
      const code = (lang ? lines.slice(1) : lines).join('\n');
      return (
        <pre
          key={idx}
          className="my-2 p-3 rounded-xl bg-slate-950 text-slate-100 text-xs overflow-x-auto font-mono border border-slate-800"
        >
          {lang && <div className="text-[10px] uppercase text-slate-400 mb-1.5">{lang}</div>}
          <code>{code}</code>
        </pre>
      );
    }

    return (
      <div key={idx} className="whitespace-pre-wrap leading-relaxed">
        {part.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, i) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
              <strong key={i} className="font-semibold">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith('`') && seg.endsWith('`')) {
            return (
              <code
                key={i}
                className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700/70 text-[12px] font-mono"
              >
                {seg.slice(1, -1)}
              </code>
            );
          }
          return seg;
        })}
      </div>
    );
  });
}

export default function MessageBubble({ message, botName, onRate }) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <Bot className="w-4 h-4" />
        </div>
      )}

      <div className={`max-w-[82%] sm:max-w-[74%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className="flex items-center gap-2 mb-1 px-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isUser ? 'You' : botName || 'Nova AI'}
          </span>
          {!isUser && message.cached && (
            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              <Zap className="w-2.5 h-2.5" /> Cached
            </span>
          )}
          {!isUser && typeof message.latencyMs === 'number' && message.latencyMs > 0 && (
            <span className="text-[10px] text-slate-400">{message.latencyMs}ms</span>
          )}
        </div>

        <div
          className={`rounded-2xl px-4 py-3 text-sm shadow-sm ${
            isUser
              ? 'bg-indigo-600 text-white rounded-tr-sm'
              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-sm'
          }`}
        >
          {renderFormattedText(message.content)}
        </div>

        {!isUser && (
          <div className="flex items-center gap-1 mt-1.5 px-1">
            <button
              onClick={handleCopy}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Copy response"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => onRate?.(message.id, message.rating === 'up' ? null : 'up')}
              className={`p-1 rounded-md transition ${
                message.rating === 'up'
                  ? 'text-emerald-500 bg-emerald-500/10'
                  : 'text-slate-400 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Helpful response"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => onRate?.(message.id, message.rating === 'down' ? null : 'down')}
              className={`p-1 rounded-md transition ${
                message.rating === 'down'
                  ? 'text-rose-500 bg-rose-500/10'
                  : 'text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Needs improvement"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isUser && (
        <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-1">
          <UserIcon className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}
