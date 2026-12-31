import React from 'react';
import { Sparkles, RefreshCw, MessageSquare, Menu, CheckCircle2, Palette } from 'lucide-react';
import type { Campaign, CampaignDashboardData, NavSection, ThemeId } from '../types';
import { formatINR } from '../api';

interface TopBarProps {
  campaigns: Campaign[];
  selectedCampaignId: number | null;
  dashboard: CampaignDashboardData | null;
  onSelectCampaign: (id: number) => void;
  onNavigate: (section: NavSection) => void;
  onRefresh: () => void;
  loading: boolean;
  onToggleCopilot: () => void;
  copilotOpen: boolean;
  onToggleMobileNav: () => void;
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
}

const THEMES: { id: ThemeId; label: string; dot1: string; dot2: string }[] = [
  { id: 'emerald-gold', label: 'Emerald & Gold', dot1: '#10b981', dot2: '#f59e0b' },
  { id: 'cobalt-rose', label: 'Cobalt & Rose', dot1: '#3b82f6', dot2: '#f43f5e' },
  { id: 'violet-cyan', label: 'Violet & Cyan', dot1: '#8b5cf6', dot2: '#06b6d4' },
];

export const TopBar: React.FC<TopBarProps> = ({
  campaigns,
  selectedCampaignId,
  dashboard,
  onSelectCampaign,
  onNavigate,
  onRefresh,
  loading,
  onToggleCopilot,
  copilotOpen,
  onToggleMobileNav,
  theme,
  onChangeTheme,
}) => {
  const hasAgents = (dashboard?.agent_runs.length ?? 0) >= 3;
  const hasPerf = (dashboard?.performance_logs.length ?? 0) > 0;
  const hasApprovedRealloc =
    dashboard?.reallocation_proposals.some((p) => p.status === 'approved') ?? false;

  const steps: { label: string; done: boolean; target: NavSection }[] = [
    { label: 'Brief', done: !!dashboard, target: 'create' },
    { label: 'AI Agents', done: hasAgents, target: 'agents' },
    { label: 'Tranche 1', done: hasAgents, target: 'budget' },
    { label: 'Test Results', done: hasPerf, target: 'performance' },
    { label: 'Reallocated', done: hasApprovedRealloc, target: 'reallocation' },
  ];

  return (
    <header className="h-16 border-b border-white/[0.07] bg-[#060917]/85 backdrop-blur-2xl px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileNav}
          className="lg:hidden p-2 rounded-lg border border-white/10 text-slate-300 hover:text-white"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold hidden sm:inline">
            Campaign
          </span>
          <select
            value={selectedCampaignId ?? ''}
            onChange={(e) => onSelectCampaign(Number(e.target.value))}
            className="bg-slate-900/90 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-cyan-400 max-w-[240px] truncate"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({formatINR(c.total_budget)})
              </option>
            ))}
          </select>
        </div>

        {/* Live Workflow Stepper */}
        {dashboard && (
          <div className="hidden xl:flex items-center gap-1.5 pl-3 border-l border-white/[0.08]">
            {steps.map((st, idx) => (
              <React.Fragment key={st.label}>
                <button
                  onClick={() => onNavigate(st.target)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition ${
                    st.done
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25'
                      : 'bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white'
                  }`}
                >
                  {st.done && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                  <span>{st.label}</span>
                </button>
                {idx < steps.length - 1 && <span className="text-slate-600 text-xs">›</span>}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden md:flex items-center gap-1 bg-white/[0.04] border border-white/10 rounded-xl p-1">
          <Palette className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5" />
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => onChangeTheme(t.id)}
              title={t.label}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition ${
                theme === t.id
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: t.dot1 }} />
              <span className="w-2 h-2 rounded-full" style={{ background: t.dot2 }} />
            </button>
          ))}
        </div>

        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.04] border border-white/10 text-slate-300 hover:text-white hover:border-cyan-500/40 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
          <span className="hidden sm:inline">Sync</span>
        </button>

        <button
          onClick={onToggleCopilot}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border ${
            copilotOpen
              ? 'bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-500/25'
              : 'bg-gradient-to-r from-purple-600/25 to-cyan-500/20 text-cyan-200 border-purple-500/40 hover:border-cyan-400/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
          <span>AI Co-Pilot</span>
          <MessageSquare className="w-3.5 h-3.5 hidden sm:inline" />
        </button>
      </div>
    </header>
  );
};
