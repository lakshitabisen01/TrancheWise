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
      text: 'Hi! Ask me why a creator was recommended or flagged, test a budget scenario, or adjust your initial testing split.',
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
        { role: 'assistant', text: `Something went wrong: ${err.message || 'Could not reach the decision engine.'}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="fixed inset-0 sm:static sm:w-96 border-l border-[#E2DDD2] bg-white flex flex-col h-full shrink-0 z-40">
      <div className="px-4 py-3.5 border-b border-[#E2DDD2] flex items-center justify-between bg-[#172B4D] text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E7B85B]" />
          <span className="font-display font-semibold text-sm">AI Investment Co-Pilot</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close Co-Pilot"
          className="p-2 rounded-lg text-[#B8C4D9] hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2.5 border-b border-[#E2DDD2] flex flex-wrap gap-1.5 bg-[#F7F5F0]">
        {SUGGESTED_PROMPTS.slice(0, 4).map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-white hover:border-[#159A8C] border border-[#E2DDD2] text-[#4A5B78] hover:text-[#172B4D] transition text-left"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F5F0]/60">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-xl p-3.5 text-xs leading-relaxed whitespace-pre-line ${
              m.role === 'user'
                ? 'bg-[#159A8C] text-white ml-6 shadow-sm'
                : 'bg-white border border-[#E2DDD2] text-[#172B4D] mr-4 shadow-xs'
            }`}
          >
            {m.action && (
              <div className="mb-1.5 inline-block px-2 py-0.5 rounded bg-[#E7B85B]/20 text-[#8A6112] border border-[#E7B85B]/40 text-[10px] font-semibold uppercase tracking-wider">
                {m.action.replace(/_/g, ' ')}
              </div>
            )}
            <div>{m.text}</div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#159A8C] px-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Checking your campaign data...</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-[#E2DDD2] bg-white flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question or adjust your budget..."
          className="flex-1 input-dark rounded-xl px-3 py-2 text-xs"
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
