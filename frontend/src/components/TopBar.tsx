import React from 'react';
import { Sparkles, RefreshCw, Menu, CheckCircle2, Database, Lock, UserCheck } from 'lucide-react';
import type { AuthStatus, Campaign, CampaignDashboardData, NavSection } from '../types';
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
  includeSample?: boolean;
  onOpenSampleModal?: () => void;
  authStatus?: AuthStatus;
  onOpenAuthModal?: () => void;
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
  includeSample = false,
  onOpenSampleModal,
  authStatus,
  onOpenAuthModal,
}) => {
  const hasAgents = (dashboard?.agent_runs.length ?? 0) >= 3;
  const hasPerf = (dashboard?.performance_logs.length ?? 0) > 0;
  const hasApprovedRealloc =
    dashboard?.reallocation_proposals.some((p) => p.status === 'approved') ?? false;

  const steps: { label: string; done: boolean; target: NavSection }[] = [
    { label: 'Brief', done: !!dashboard, target: 'create' },
    { label: 'AI Insights', done: hasAgents, target: 'agents' },
    { label: 'Tranche 1', done: hasAgents, target: 'budget' },
    { label: 'Test Results', done: hasPerf, target: 'performance' },
    { label: 'Approved', done: hasApprovedRealloc, target: 'reallocation' },
  ];

  return (
    <header className="h-15 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={onToggleMobileNav}
          className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] shrink-0"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
          <span className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold hidden sm:inline shrink-0">
            Campaign
          </span>
          <select
            value={selectedCampaignId ?? ''}
            onChange={(e) => onSelectCampaign(Number(e.target.value))}
            className="input-dark rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-medium w-full min-w-[140px] sm:w-[210px] lg:w-[230px] shrink-0 truncate"
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({formatINR(c.total_budget)})
              </option>
            ))}
          </select>
        </div>

        {dashboard && (
          <div className="hidden 2xl:flex items-center gap-1.5 pl-3 border-l border-[#E2E8F0] shrink-0">
            {steps.map((st, idx) => (
              <React.Fragment key={st.label}>
                <button
                  onClick={() => onNavigate(st.target)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition whitespace-nowrap ${
                    st.done
                      ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                      : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                  }`}
                >
                  {st.done && <CheckCircle2 className="w-3 h-3 text-[#059669]" />}
                  <span>{st.label}</span>
                </button>
                {idx < steps.length - 1 && <span className="text-[#CBD5E1] text-xs">›</span>}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onOpenAuthModal && (
          <button
            onClick={onOpenAuthModal}
            title={authStatus?.authenticated ? `Signed in as ${authStatus.username}` : 'Brand Manager Sign In'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border transition whitespace-nowrap shrink-0 ${
              authStatus?.authenticated
                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] font-medium'
                : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            {authStatus?.authenticated ? (
              <UserCheck className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {authStatus?.authenticated ? authStatus.username || 'Manager' : 'Sign In'}
            </span>
          </button>
        )}
        {onOpenSampleModal && (
          <button
            onClick={onOpenSampleModal}
            title="Toggle Sample data"
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border transition whitespace-nowrap shrink-0 ${
              includeSample
                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] font-medium'
                : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Sample data</span>
          </button>
        )}
        <button
          onClick={onRefresh}
          disabled={loading}
          title="Refresh campaign data"
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs btn-secondary disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#4F46E5]' : ''}`} />
          <span className="hidden sm:inline">Sync</span>
        </button>

        <button
          onClick={onToggleCopilot}
          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border whitespace-nowrap shrink-0 ${
            copilotOpen
              ? 'bg-[#0F172A] text-white border-[#0F172A]'
              : 'bg-[#4F46E5] text-white border-[#4F46E5] hover:bg-[#4338CA]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>AI Co-Pilot</span>
        </button>
      </div>
    </header>
  );
};
