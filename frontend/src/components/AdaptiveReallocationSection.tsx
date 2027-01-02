import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GitBranch,
  Sparkles,
  Check,
  X,
  Loader2,
  AlertCircle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import type {
  CreatorRecommendation,
  ReallocationProposal,
  PerformanceLog,
  NavSection,
} from '../types';
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface AdaptiveReallocationSectionProps {
  campaignId: number;
  recommendations: CreatorRecommendation[];
  proposals: ReallocationProposal[];
  performanceLogs: PerformanceLog[];
  onUpdated: () => void;
  onNavigate?: (section: NavSection) => void;
  performance3D?: React.ReactNode;
}

export const AdaptiveReallocationSection: React.FC<AdaptiveReallocationSectionProps> = ({
  campaignId,
  recommendations,
  proposals,
  performanceLogs,
  onUpdated,
  onNavigate,
  performance3D,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [visualTab, setVisualTab] = useState<'confidence' | 'scores' | 'flow3d'>('confidence');
  const autoProposedForCampaign = useRef<number | null>(null);

  const latest = proposals[0] || null;

  const tranche1Creators = useMemo(
    () =>
      recommendations.filter(
        (r) => r.allocation_tier === 'testing' && r.initial_allocation_inr > 0
      ),
    [recommendations]
  );

  const loggedCreatorIds = useMemo(
    () => new Set(performanceLogs.map((l) => l.creator_id)),
    [performanceLogs]
  );

  const awaitingCreators = useMemo(
    () => tranche1Creators.filter((c) => !loggedCreatorIds.has(c.creator_id)),
    [tranche1Creators, loggedCreatorIds]
  );

  // Automatically generate a proposal if performance logs exist but no proposal exists yet
  useEffect(() => {
    if (
      performanceLogs.length > 0 &&
      !latest &&
      !loading &&
      autoProposedForCampaign.current !== campaignId
    ) {
      autoProposedForCampaign.current = campaignId;
      handlePropose();
    }
  }, [campaignId, performanceLogs.length, latest]);

  const handlePropose = async () => {
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      await api.proposeReallocation(campaignId);
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Could not generate reallocation proposal');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      const res = await api.approveReallocation(campaignId, id);
      setActionMsg(
        `Approved Proposal #${id}: released ${formatINR(res.reserved_committed_inr)} from Tranche 2 reserve.`
      );
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Could not approve reallocation');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: number) => {
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      await api.rejectReallocation(campaignId, id);
      setActionMsg(`Rejected Proposal #${id}. Reserved Tranche 2 capital remains untouched.`);
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Could not reject reallocation');
    } finally {
      setLoading(false);
    }
  };

  const scoreChartData = latest
    ? latest.proposed_allocations.map((a) => ({
        name: a.display_name.length > 14 ? `${a.display_name.slice(0, 13)}…` : a.display_name,
        'Prior Score': a.previous_score,
        'Updated Score': a.adjusted_score,
      }))
    : [];

  const confidenceChartData = latest
    ? latest.proposed_allocations
        .filter((a) => typeof a.prior_confidence === 'number' && typeof a.updated_confidence === 'number')
        .map((a) => ({
          name: a.display_name.length > 14 ? `${a.display_name.slice(0, 13)}…` : a.display_name,
          'Prior Confidence (%)': a.prior_confidence,
          'Updated Confidence (%)': a.updated_confidence,
        }))
    : [];

  const lastPerfUpdate = performanceLogs[0]?.logged_at
    ? new Date(performanceLogs[0].logged_at).toLocaleString()
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Adaptive Reallocation</h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Compare actual test results against ML forecasts and approve Tranche 2 reserve shifts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          {lastPerfUpdate && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
              <Clock className="w-3.5 h-3.5 text-[#4F46E5]" />
              Data updated: {lastPerfUpdate}
            </span>
          )}
          {performanceLogs.length > 0 && (
            <button
              onClick={handlePropose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-45 whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Recalculate Proposal
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-[#4F46E5]/10 border border-[#4F46E5]/35 text-xs text-[#4338CA]">
          {actionMsg}
        </div>
      )}

      {/* Minimal, Informative Empty State when no test-post results exist */}
      {performanceLogs.length === 0 && (
        <div className="surface-card rounded-2xl p-6 border-[#D97706]/45 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#D97706]/20 border border-[#D97706]/50 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 text-[#D97706]" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Awaiting Tranche 1 Test-Post Results
                </h2>
                <p className="text-xs text-[#475569] leading-relaxed max-w-2xl">
                  {tranche1Creators.length > 0
                    ? `${awaitingCreators.length} Tranche 1 funded creator(s) are currently awaiting actual test-post results. Record at least one creator's verified views, engagement rate, and spend to unlock evidence-weighted Tranche 2 reallocation.`
                    : 'No Tranche 1 test-post results have been recorded yet. Fund Tranche 1 creators and log their actual post metrics in Performance Tracking to generate a Tranche 2 proposal.'}
                </p>
              </div>
            </div>

            {onNavigate && (
              <button
                onClick={() => onNavigate(tranche1Creators.length > 0 ? 'performance' : 'budget')}
                className="px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <span>
                  {tranche1Creators.length > 0 ? 'Go to Performance Tracking' : 'Go to Budget Allocation'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {tranche1Creators.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[#475569] font-medium">Awaiting results ({awaitingCreators.length}):</span>
              {awaitingCreators.map((c) => (
                <span
                  key={c.creator_id}
                  className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]"
                >
                  {c.display_name} ({formatINR(c.initial_allocation_inr)})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Subtle coverage bar when some logs exist but more Tranche 1 creators are awaiting */}
      {performanceLogs.length > 0 && awaitingCreators.length > 0 && (
        <div className="px-4 py-2.5 rounded-xl bg-[#0e131d] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#475569]">
            <strong className="text-[#0F172A]">{tranche1Creators.length - awaitingCreators.length}</strong> of{' '}
            <strong className="text-[#0F172A]">{tranche1Creators.length}</strong> Tranche 1 creators logged •{' '}
            {awaitingCreators.length} still awaiting results
          </span>
          {onNavigate && (
            <button
              onClick={() => onNavigate('performance')}
              className="text-[#4F46E5] hover:underline font-medium inline-flex items-center gap-1"
            >
              <span>Log remaining results</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Clean Evidence Comparison Cards (Actual vs ML Predicted) */}
      {performanceLogs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {performanceLogs.slice(0, 3).map((l) => {
            const beat = l.prediction_error_pct >= 0;
            const maxV = Math.max(l.predicted_central, l.actual_views, 1);
            return (
              <div key={l.id} className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F172A] truncate">{l.display_name}</div>
                      <div className="text-[11px] text-[#475569] tabular-nums">{formatINR(l.actual_spend_inr)} test</div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                      beat
                        ? 'bg-[#4F46E5]/12 text-[#4F46E5] border border-[#4F46E5]/35'
                        : 'bg-[#DC2626]/20 text-[#B91C1C] border border-[#DC2626]/45'
                    }`}
                  >
                    {beat ? '+' : ''}{l.prediction_error_pct}% {beat ? 'Beat' : 'Miss'}
                  </span>
                </div>

                <div className="space-y-2 text-[11px] tabular-nums">
                  <div>
                    <div className="flex justify-between text-[#475569] mb-1">
                      <span>ML Predicted</span>
                      <span>{formatCompact(l.predicted_central)} views</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#232936] overflow-hidden">
                      <div
                        className="h-full bg-[#6b7280] rounded-full"
                        style={{ width: `${Math.round((l.predicted_central / maxV) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[#0F172A] mb-1">
                      <span>Actual Views</span>
                      <span className={beat ? 'text-[#4F46E5] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                        {formatCompact(l.actual_views)} views ({l.actual_engagement_rate}% ER)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#232936] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${beat ? 'bg-[#4F46E5]' : 'bg-[#DC2626]'}`}
                        style={{ width: `${Math.round((l.actual_views / maxV) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tabbed Visualisation: Confidence vs Score Shift vs 3D Flow */}
      {performanceLogs.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#4F46E5] shrink-0" />
              <h2 className="font-display text-sm font-semibold text-[#0F172A]">
                {visualTab === 'confidence'
                  ? 'Before vs After Confidence Score'
                  : visualTab === 'scores'
                  ? 'Before vs After Decision Score'
                  : '3D Performance & Reallocation Flow'}
              </h2>
              <span className="shrink-0 whitespace-nowrap">
                <ProvenanceBadge kind="ml" text="Evidence-Weighted" />
              </span>
            </div>

            <div className="flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-1 text-xs">
              <button
                onClick={() => setVisualTab('confidence')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  visualTab === 'confidence' ? 'bg-[#4F46E5]/12 text-[#4F46E5]' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Confidence (2D)
              </button>
              <button
                onClick={() => setVisualTab('scores')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  visualTab === 'scores' ? 'bg-[#4F46E5]/12 text-[#4F46E5]' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Score Shift (2D)
              </button>
              <button
                onClick={() => setVisualTab('flow3d')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  visualTab === 'flow3d' ? 'bg-[#4F46E5]/12 text-[#4F46E5]' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                3D Flow
              </button>
            </div>
          </div>

          {visualTab === 'confidence' && (
            loading && confidenceChartData.length === 0 ? (
              <div className="h-56 flex items-center justify-center gap-2 text-xs text-[#475569]">
                <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5]" />
                <span>Computing confidence shifts from actual test-post results...</span>
              </div>
            ) : confidenceChartData.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={confidenceChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={11} />
                    <YAxis stroke="#475569" fontSize={11} domain={[0, 100]} unit="%" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Prior Confidence (%)" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Updated Confidence (%)" fill="#0F172A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <ShieldCheck className="w-6 h-6 text-[#0F172A]" />
                <p className="text-xs text-[#475569] max-w-md">
                  Click <strong>Recalculate Proposal</strong> to compute before-and-after ML confidence scores from your recorded test-post evidence.
                </p>
              </div>
            )
          )}

          {visualTab === 'scores' && (
            scoreChartData.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" stroke="#475569" fontSize={11} />
                    <YAxis stroke="#475569" fontSize={11} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Prior Score" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Updated Score" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <TrendingUp className="w-6 h-6 text-[#4F46E5]" />
                <p className="text-xs text-[#475569] max-w-md">
                  Click <strong>Recalculate Proposal</strong> to compute decision score shifts.
                </p>
              </div>
            )
          )}

          {visualTab === 'flow3d' && (
            <div className="h-72 rounded-xl overflow-hidden bg-[#F8FAFC] border border-[#E2E8F0]">
              {performance3D}
            </div>
          )}
        </div>
      )}

      {/* Proposal Card */}
      {latest && (
        <div className="surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-display font-semibold text-[#0F172A]">
                  Reallocation Proposal #{latest.id}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                    latest.status === 'approved'
                      ? 'bg-[#4F46E5]/12 text-[#4F46E5] border-[#4F46E5]/35'
                      : latest.status === 'pending'
                      ? 'bg-[#D97706]/20 text-[#B45309] border-[#D97706]/50'
                      : 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
                  }`}
                >
                  {latest.status}
                </span>
                <span className="text-[11px] text-[#64748B]">
                  Generated {new Date(latest.created_at).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{latest.summary_reason}</p>
            </div>

            {latest.status === 'pending' && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => handleReject(latest.id)}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  onClick={() => handleApprove(latest.id)}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" /> Approve & Release Reserve
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {latest.proposed_allocations.map((a) => {
              const dir = a.allocation_direction || 'unchanged';
              return (
                <div key={a.creator_id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreatorAvatar name={a.display_name} photoUrl={a.photo_url} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#0F172A] truncate">{a.display_name}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              dir === 'increased'
                                ? 'bg-[#4F46E5]/12 text-[#4F46E5]'
                                : dir === 'decreased'
                                ? 'bg-[#DC2626]/20 text-[#B91C1C]'
                                : 'bg-[#F1F5F9] text-[#475569]'
                            }`}
                          >
                            {dir === 'increased' ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : dir === 'decreased' ? (
                              <TrendingDown className="w-3 h-3" />
                            ) : (
                              <Minus className="w-3 h-3" />
                            )}
                            {dir}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#4F46E5] font-medium">{a.status_tag}</div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-base font-display font-bold text-[#0F172A]">
                        {formatINR(a.recommended_reserved_inr)}
                      </div>
                      <div className="text-[11px] text-[#475569]">{a.share_pct}% of reserve</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#475569] tabular-nums">
                    <span>
                      Decision Score: {a.previous_score} →{' '}
                      <span className="text-[#4F46E5] font-semibold">{a.adjusted_score}</span>
                    </span>
                    {typeof a.prior_confidence === 'number' && typeof a.updated_confidence === 'number' && (
                      <span>
                        Confidence: {a.prior_confidence}% →{' '}
                        <span className="text-[#0F172A] font-semibold">{a.updated_confidence}%</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{a.explanation}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
