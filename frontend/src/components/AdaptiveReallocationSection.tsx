import React, { useState } from 'react';
import { GitBranch, Sparkles, Check, X, Loader2, AlertCircle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import type { ReallocationProposal, PerformanceLog } from '../types';
import { api, formatINR } from '../api';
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
          <p className="text-sm text-slate-400 mt-0.5">
            Evidence-based reserved budget redistribution. Requires explicit manager approval before committing funds.
          </p>
        </div>

        <button
          onClick={handlePropose}
          disabled={loading || performanceLogs.length === 0}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/20 flex items-center gap-2 hover:opacity-95 transition disabled:opacity-45"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate Adaptive Reallocation Proposal
        </button>
      </div>

      {performanceLogs.length === 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>
            Log at least one actual test-post result in <strong>Performance Tracking</strong> to enable evidence-based reallocation.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* 3D + 2D Score Shift */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <GitBranch className="w-4 h-4 text-cyan-400" />
              <span>3D Performance & Reallocation Flow</span>
            </div>
            <ProvenanceBadge kind="ml" text="EVIDENCE-WEIGHTED" />
          </div>
          <div className="h-[300px] rounded-xl overflow-hidden bg-[#04060f] border border-white/[0.07]">
            {performance3D}
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col">
          <h2 className="font-display text-sm font-semibold text-white mb-1">
            Before vs After Confidence Score
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Bayesian shrinkage caps overreaction to single-post variance
          </p>
          {scoreChartData.length > 0 ? (
            <div className="flex-1 min-h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#070b1c', borderColor: 'rgba(139,92,246,0.4)', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Prior Score" fill="#475569" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Updated Score" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              Generate a reallocation proposal to compare prior vs evidence-updated scores.
            </div>
          )}
        </div>
      </div>

      {/* Proposal Card */}
      {latest && (
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-display font-semibold text-white">
                  Reallocation Proposal #{latest.id}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                    latest.status === 'approved'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : latest.status === 'pending'
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      : 'bg-slate-700/40 text-slate-400 border-slate-600/40'
                  }`}
                >
                  {latest.status}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{latest.summary_reason}</p>
            </div>

            {latest.status === 'pending' && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => handleReject(latest.id)}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  onClick={() => handleApprove(latest.id)}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" /> Approve & Apply Allocation
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {latest.proposed_allocations.map((a) => (
              <div key={a.creator_id} className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <CreatorAvatar name={a.display_name} photoUrl={a.photo_url} size="sm" />
                    <div>
                      <div className="text-sm font-semibold text-white">{a.display_name}</div>
                      <div className="text-[11px] text-cyan-300 font-medium">{a.status_tag}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-display font-bold text-white">
                      {formatINR(a.recommended_reserved_inr)}
                    </div>
                    <div className="text-[11px] text-purple-300">{a.share_pct}% of reserved</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  Score: {a.previous_score} → <span className="text-white font-semibold">{a.adjusted_score}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{a.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
