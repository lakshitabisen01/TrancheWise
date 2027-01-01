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
      text: 'Hello! Ask me why creators were recommended or rejected, simulate budget changes, or adjust tranche allocations directly.',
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
    <aside className="fixed inset-0 sm:static sm:w-96 border-l border-[#232936] bg-[#0a0d12] flex flex-col h-full shrink-0 z-40">
      <div className="px-4 py-3.5 border-b border-[#232936] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-green-400" />
          <span className="font-display font-semibold text-sm text-white">AI Investment Co-Pilot</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Co-Pilot"
          className="p-2 rounded-lg text-[#9ca3af] hover:text-white hover:bg-[#131720]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2.5 border-b border-[#232936] flex flex-wrap gap-1.5 bg-[#0c0f14]">
        {SUGGESTED_PROMPTS.slice(0, 4).map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-[#131720] hover:border-green-500/40 border border-[#232936] text-[#9ca3af] hover:text-white transition text-left"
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
                ? 'bg-green-500/12 border border-green-500/25 text-[#f3f4f6] ml-6'
                : 'bg-[#131720] border border-[#232936] text-[#d1d5db] mr-4'
            }`}
          >
            {m.action && (
              <div className="mb-1.5 inline-block px-2 py-0.5 rounded bg-green-500/15 text-green-400 border border-green-500/25 text-[10px] font-semibold uppercase tracking-wider">
                {m.action.replace(/_/g, ' ')}
              </div>
            )}
            <div>{m.text}</div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-green-400 px-2">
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
        className="p-3 border-t border-[#232936] flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask or command TrancheWise..."
          className="flex-1 input-dark rounded-xl px-3 py-2 text-xs placeholder-[#6b7280]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="p-2 rounded-xl btn-primary disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
