import React, { useState } from 'react';
import { GitBranch, Sparkles, Check, X, Loader2, AlertCircle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import type { ReallocationProposal, PerformanceLog } from '../types';
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface AdaptiveReallocationSectionProps {
  campaignId: number;
  proposals: ReallocationProposal[];
  performanceLogs: PerformanceLog[];
  onUpdated: () => void;
  performance3D?: React.ReactNode;
}

export const AdaptiveReallocationSection: React.FC<AdaptiveReallocationSectionProps> = ({
  campaignId,
  proposals,
  performanceLogs,
  onUpdated,
  performance3D,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visualTab, setVisualTab] = useState<'scores' | 'flow3d'>('scores');

  const latest = proposals[0] || null;

  const handlePropose = async () => {
    setLoading(true);
    setError(null);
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
    try {
      await api.approveReallocation(campaignId, id);
      onUpdated();
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: number) => {
    setLoading(true);
    try {
      await api.rejectReallocation(campaignId, id);
      onUpdated();
    } finally {
      setLoading(false);
    }
  };

  const scoreChartData = latest
    ? latest.proposed_allocations.map((a) => ({
        name: a.creator_id,
        'Prior Score': a.previous_score,
        'Updated Score': a.adjusted_score,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Adaptive Reallocation</h1>
          <p className="text-sm text-[#9ca3af] mt-0.5">
            Compare actual test results against ML forecasts and approve Tranche 2 reserve shifts.
          </p>
        </div>

        <button
          onClick={handlePropose}
          disabled={loading || performanceLogs.length === 0}
          className="px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-45 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate Reallocation Proposal
        </button>
      </div>

      {performanceLogs.length === 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>
            Log at least one actual test-post result in <strong>Performance Tracking</strong> to enable adaptive reallocation.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Clean Evidence Comparison Cards (from Performance Logs) */}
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
                      <div className="text-xs font-semibold text-white truncate">{l.display_name}</div>
                      <div className="text-[11px] text-[#9ca3af] tabular-nums">{formatINR(l.actual_spend_inr)} test</div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                      beat
                        ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {beat ? '+' : ''}{l.prediction_error_pct}% {beat ? 'Beat' : 'Miss'}
                  </span>
                </div>

                <div className="space-y-2 text-[11px] tabular-nums">
                  <div>
                    <div className="flex justify-between text-[#9ca3af] mb-1">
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
                    <div className="flex justify-between text-[#f3f4f6] mb-1">
                      <span>Actual Views</span>
                      <span className={beat ? 'text-green-400 font-semibold' : 'text-rose-300 font-semibold'}>
                        {formatCompact(l.actual_views)} views ({l.actual_engagement_rate}% ER)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#232936] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${beat ? 'bg-green-500' : 'bg-rose-400'}`}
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

      {/* Tabbed Visualisation: Score Shift vs 3D Flow */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="w-4 h-4 text-green-400 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-white">
              {visualTab === 'scores' ? 'Before vs After Confidence Score' : '3D Performance & Reallocation Flow'}
            </h2>
            <span className="shrink-0 whitespace-nowrap">
              <ProvenanceBadge kind="ml" text="Evidence-Weighted" />
            </span>
          </div>

          <div className="flex items-center gap-1 bg-[#0c0f14] border border-[#232936] rounded-xl p-1 text-xs">
            <button
              onClick={() => setVisualTab('scores')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                visualTab === 'scores' ? 'bg-green-500/15 text-green-400' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              Score Shift (2D)
            </button>
            <button
              onClick={() => setVisualTab('flow3d')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                visualTab === 'flow3d' ? 'bg-green-500/15 text-green-400' : 'text-[#9ca3af] hover:text-white'
              }`}
            >
              3D Flow
            </button>
          </div>
        </div>

        {visualTab === 'scores' ? (
          scoreChartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#232936" />
                  <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={11} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#131720', borderColor: '#232936', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Prior Score" fill="#374151" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Updated Score" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-[#9ca3af]">
              Generate a reallocation proposal to compare prior vs evidence-updated scores.
            </div>
          )
        ) : (
          <div className="h-72 rounded-xl overflow-hidden bg-[#0c0f14] border border-[#232936]">
            {performance3D}
          </div>
        )}
      </div>

      {/* Proposal Card */}
      {latest && (
        <div className="surface-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#232936]">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-display font-semibold text-white">
                  Reallocation Proposal #{latest.id}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                    latest.status === 'approved'
                      ? 'bg-green-500/15 text-green-400 border-green-500/30'
                      : latest.status === 'pending'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-[#181d28] text-[#9ca3af] border-[#232936]'
                  }`}
                >
                  {latest.status}
                </span>
              </div>
              <p className="text-xs text-[#9ca3af] mt-1.5 leading-relaxed">{latest.summary_reason}</p>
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
            {latest.proposed_allocations.map((a) => (
              <div key={a.creator_id} className="p-4 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CreatorAvatar name={a.display_name} photoUrl={a.photo_url} size="sm" />
                    <div>
                      <div className="text-sm font-semibold text-white">{a.display_name}</div>
                      <div className="text-[11px] text-green-400 font-medium">{a.status_tag}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-display font-bold text-white">
                      {formatINR(a.recommended_reserved_inr)}
                    </div>
                    <div className="text-[11px] text-[#9ca3af]">{a.share_pct}% of reserve</div>
                  </div>
                </div>
                <div className="text-[11px] text-[#9ca3af] tabular-nums">
                  Score: {a.previous_score} → <span className="text-green-400 font-semibold">{a.adjusted_score}</span>
                </div>
                <p className="text-xs text-[#9ca3af] leading-relaxed">{a.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
