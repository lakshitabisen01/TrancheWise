import React, { useState } from 'react';
import {
  X,
  Briefcase,
  ShieldCheck,
  ArrowRight,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type { CampaignDashboardData, NavSection } from '../types';
import { api, formatCompact, formatINR } from '../api';
import { CreatorAvatar } from './CreatorAvatar';

interface AllocationSummaryDrawerProps {
  open: boolean;
  onClose: () => void;
  dashboard: CampaignDashboardData | null;
  onNavigate: (section: NavSection) => void;
  onUpdated: () => void;
}

export const AllocationSummaryDrawer: React.FC<AllocationSummaryDrawerProps> = ({
  open,
  onClose,
  dashboard,
  onNavigate,
  onUpdated,
}) => {
  const [approving, setApproving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const campaign = dashboard?.campaign;
  const recommendations = dashboard?.recommendations || [];
  const testingCreators = recommendations.filter((r) => r.allocation_tier === 'testing');
  const reservedCreators = recommendations.filter((r) => r.allocation_tier === 'reserved');
  const latestProposal = dashboard?.reallocation_proposals[0] || null;

  const testingPool = campaign ? campaign.total_budget * (campaign.initial_tranche_pct / 100) : 0;
  const reservedPool = campaign ? campaign.total_budget * (campaign.reserved_tranche_pct / 100) : 0;
  const committedTesting = testingCreators.reduce((sum, r) => sum + r.initial_allocation_inr, 0);

  const handleApproveProposal = async () => {
    if (!campaign || !latestProposal || latestProposal.status !== 'pending') return;
    setApproving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.approveReallocation(campaign.id, latestProposal.id);
      setFeedback(`Approved Proposal #${latestProposal.id} (${formatINR(res.reserved_committed_inr)} released).`);
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to approve reallocation proposal.');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C2420]/40 backdrop-blur-xs">
      <div className="flex-1" onClick={onClose} />
      <aside className="w-full max-w-md bg-[#FCFBF8] border-l border-[#DED8CC] h-full flex flex-col shadow-2xl animate-fade-up">
        <div className="px-5 py-4 border-b border-[#DED8CC] bg-[#1C2420] text-[#FCFBF8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Briefcase className="w-4 h-4 text-[#C98A2B]" />
            <div>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wide">
                Capital Allocation Ledger
              </h2>
              <p className="text-[11px] text-[#C5C9C2]">
                {campaign ? campaign.name : 'No active campaign'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Allocation Summary"
            className="p-2 rounded-lg text-[#C5C9C2] hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!campaign ? (
            <div className="p-6 rounded-2xl bg-[#F6F3EC] border border-[#DED8CC] text-center space-y-3">
              <p className="text-xs text-[#5C645E]">
                Create or select a campaign to review its Tranche 1 & Tranche 2 capital allocations.
              </p>
              <button
                onClick={() => {
                  onClose();
                  onNavigate('create');
                }}
                className="px-4 py-2 rounded-xl text-xs btn-primary"
              >
                Create Campaign
              </button>
            </div>
          ) : (
            <>
              {/* Capital Breakdown Summary */}
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-3.5 rounded-2xl bg-[#F6F3EC] border border-[#DED8CC]">
                  <div className="text-[11px] text-[#5C645E]">Tranche 1 ({campaign.initial_tranche_pct}%)</div>
                  <div className="font-display text-xl font-bold text-[#1E4D3B] mt-0.5">
                    {formatINR(testingPool)}
                  </div>
                  <div className="text-[11px] text-[#5C645E] mt-1">
                    Committed: {formatINR(committedTesting)}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F6F3EC] border border-[#DED8CC]">
                  <div className="text-[11px] text-[#5C645E]">Tranche 2 ({campaign.reserved_tranche_pct}%)</div>
                  <div className="font-display text-xl font-bold text-[#1C2420] mt-0.5">
                    {formatINR(reservedPool)}
                  </div>
                  <div className="text-[11px] text-[#5C645E] mt-1">
                    Gated Reserve Pool
                  </div>
                </div>
              </div>

              {/* Tranche 1 Funded Creators */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5C645E]">
                    Tranche 1 Testing Roster ({testingCreators.length})
                  </span>
                  <button
                    onClick={() => {
                      onClose();
                      onNavigate('creators');
                    }}
                    className="text-[11px] font-semibold text-[#1E4D3B] hover:underline"
                  >
                    Adjust Creators
                  </button>
                </div>

                {testingCreators.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] text-xs text-[#5C645E]">
                    No creators funded in Tranche 1 yet. Add pricing or run AI Insights to allocate.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {testingCreators.map((c) => (
                      <div
                        key={c.creator_id}
                        className="p-3 rounded-xl bg-white border border-[#DED8CC] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#1C2420] truncate">
                              {c.display_name}
                            </div>
                            <div className="text-[11px] text-[#5C645E] tabular-nums">
                              Est. {formatCompact(c.pred_central)} views • Score {c.decision_score}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-xs font-bold text-[#1E4D3B]">
                            {formatINR(c.initial_allocation_inr)}
                          </div>
                          <div className="text-[10px] text-[#5C645E]">Tranche 1</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending Reallocation Proposal */}
              {latestProposal && (
                <div className="p-4 rounded-2xl bg-[#ECE7DD]/70 border border-[#DED8CC] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1C2420]">
                      Tranche 2 Proposal #{latestProposal.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        latestProposal.status === 'approved'
                          ? 'bg-[#DDE7E1] text-[#1E4D3B]'
                          : latestProposal.status === 'pending'
                          ? 'bg-[#C98A2B]/20 text-[#8B5A12]'
                          : 'bg-[#DED8CC] text-[#5C645E]'
                      }`}
                    >
                      {latestProposal.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5C645E] leading-relaxed">
                    {latestProposal.summary_reason}
                  </p>
                  {latestProposal.status === 'pending' && (
                    <button
                      onClick={handleApproveProposal}
                      disabled={approving}
                      className="w-full py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-1.5"
                    >
                      {approving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      <span>Approve & Release Tranche 2</span>
                    </button>
                  )}
                </div>
              )}

              {reservedCreators.length > 0 && !latestProposal && (
                <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] flex items-start gap-2.5 text-xs text-[#5C645E]">
                  <AlertCircle className="w-4 h-4 text-[#C98A2B] shrink-0 mt-0.5" />
                  <span>
                    {reservedCreators.length} shortlisted creator(s) are waiting in Tranche 2. Log Tranche 1 test results to unlock evidence-backed reserve allocation.
                  </span>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-[#C45D3E]/15 border border-[#C45D3E]/40 text-xs text-[#8E351B]">
                  {error}
                </div>
              )}
              {feedback && (
                <div className="p-3 rounded-xl bg-[#DDE7E1] border border-[#1E4D3B]/30 text-xs text-[#1E4D3B]">
                  {feedback}
                </div>
              )}
            </>
          )}
        </div>

        {campaign && (
          <div className="p-4 border-t border-[#DED8CC] bg-[#F6F3EC] space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] text-[#5C645E]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1E4D3B] shrink-0" />
              <span>Funds are never released without Brand Manager confirmation.</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  onClose();
                  onNavigate('budget');
                }}
                className="py-2.5 rounded-xl text-xs btn-secondary"
              >
                Edit Tranches
              </button>
              <button
                onClick={() => {
                  onClose();
                  onNavigate('reallocation');
                }}
                className="py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-1"
              >
                <span>Reallocation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
