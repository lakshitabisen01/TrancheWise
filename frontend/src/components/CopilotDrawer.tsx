import React, { useState } from 'react';
import { X, Send, Sparkles, Loader2 } from 'lucide-react';
import { api } from '../api';

interface CopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  campaignId: number | null;
  onStateChanged: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  action?: string | null;
}

const SUGGESTED_PROMPTS = [
  'Why did you recommend Creator #101?',
  'Why was Creator #106 rejected?',
  'What happens if I reduce my budget to ₹6 lakh?',
  'Increase the initial testing allocation to 40%',
  'Show me lower-risk creators',
  'Compare Creator #101 and Creator #102',
  'Explain the proposed reallocation',
];

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  open,
  onClose,
  campaignId,
  onStateChanged,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hello! I am the TrancheWise AI Co-Pilot. Ask me why creators were recommended or rejected, simulate budget changes, or adjust tranche allocations directly.',
    },
  ]);

  if (!open) return null;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setSending(true);
    try {
      const res = await api.copilot(campaignId, trimmed);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply, action: res.action_taken },
      ]);
      if (res.state_changed) {
        onStateChanged();
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message || 'Failed to process request'}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="w-full sm:w-96 border-l border-indigo-500/20 bg-[#070b1c]/95 backdrop-blur-2xl flex flex-col h-full shrink-0 z-30">
      <div className="px-4 py-3.5 border-b border-indigo-500/15 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span className="font-display font-semibold text-sm text-white">AI Investment Co-Pilot</span>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2.5 border-b border-indigo-500/10 flex flex-wrap gap-1.5 bg-slate-900/40">
        {SUGGESTED_PROMPTS.slice(0, 4).map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-purple-600/30 border border-indigo-500/25 text-slate-300 hover:text-white transition text-left"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-xl p-3 text-xs leading-relaxed whitespace-pre-line ${
              m.role === 'user'
                ? 'bg-purple-600/25 border border-purple-500/35 text-slate-100 ml-6'
                : 'bg-slate-900/80 border border-indigo-500/20 text-slate-200 mr-4'
            }`}
          >
            {m.action && (
              <div className="mb-1.5 inline-block px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/25 text-[10px] font-semibold uppercase tracking-wider">
                Action: {m.action.replace(/_/g, ' ')}
              </div>
            )}
            <div>{m.text}</div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-cyan-400 px-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Querying decision engine...</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-indigo-500/15 flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask or command TrancheWise..."
          className="flex-1 bg-slate-900/90 border border-indigo-500/25 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="p-2 rounded-lg bg-gradient-to-r from-purple-600 to-cyan-500 text-white disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
