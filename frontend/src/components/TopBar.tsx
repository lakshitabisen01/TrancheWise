import React from 'react';
import { Sparkles, RefreshCw, Menu, CheckCircle2 } from 'lucide-react';
import type { Campaign, CampaignDashboardData, NavSection } from '../types';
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
}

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
}) => {
  const hasAgents = (dashboard?.agent_runs.length ?? 0) >= 3;
  const hasPerf = (dashboard?.performance_logs.length ?? 0) > 0;
  const hasApprovedRealloc =
    dashboard?.reallocation_proposals.some((p) => p.status === 'approved') ?? false;

  const steps: { label: string; done: boolean; target: NavSection }[] = [
    { label: 'Brief', done: !!dashboard, target: 'create' },
    { label: 'Agents', done: hasAgents, target: 'agents' },
    { label: 'Tranche 1', done: hasAgents, target: 'budget' },
    { label: 'Results', done: hasPerf, target: 'performance' },
    { label: 'Reallocated', done: hasApprovedRealloc, target: 'reallocation' },
  ];

  return (
    <header className="h-15 border-b border-[#232936] bg-[#0c0f14]/95 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileNav}
          className="lg:hidden p-2 rounded-lg border border-[#232936] text-[#9ca3af] hover:text-white"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] uppercase tracking-wider text-[#6b7280] font-semibold hidden sm:inline">
            Campaign
          </span>
          <select
            value={selectedCampaignId ?? ''}
            onChange={(e) => onSelectCampaign(Number(e.target.value))}
            className="input-dark rounded-xl px-3 py-1.5 text-xs font-medium max-w-[230px] truncate"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({formatINR(c.total_budget)})
              </option>
            ))}
          </select>
        </div>

        {dashboard && (
          <div className="hidden xl:flex items-center gap-1.5 pl-3 border-l border-[#232936]">
            {steps.map((st, idx) => (
              <React.Fragment key={st.label}>
                <button
                  onClick={() => onNavigate(st.target)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition ${
                    st.done
                      ? 'bg-green-500/10 text-green-400 border border-green-500/25'
                      : 'bg-[#131720] text-[#9ca3af] border border-[#232936] hover:text-white'
                  }`}
                >
                  {st.done && <CheckCircle2 className="w-3 h-3 text-green-400" />}
                  <span>{st.label}</span>
                </button>
                {idx < steps.length - 1 && <span className="text-[#4b5563] text-xs">›</span>}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onRefresh}
          disabled={loading}
          title="Refresh campaign data"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs btn-secondary disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-green-400' : ''}`} />
          <span className="hidden sm:inline">Sync</span>
        </button>

        <button
          onClick={onToggleCopilot}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border ${
            copilotOpen
              ? 'bg-green-500 text-[#07120b] border-green-400'
              : 'bg-[#131720] text-[#f3f4f6] border-[#232936] hover:border-green-500/40'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${copilotOpen ? 'text-[#07120b]' : 'text-green-400'}`} />
          <span>AI Co-Pilot</span>
        </button>
      </div>
    </header>
  );
};
