import React, { useState, useEffect } from 'react';
import { Activity, PlusCircle, Loader2, CheckCircle2, Wand2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import type { CreatorRecommendation, PerformanceLog } from '../types';
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface PerformanceTrackingSectionProps {
  campaignId: number;
  recommendations: CreatorRecommendation[];
  performanceLogs: PerformanceLog[];
  onLogged: () => void;
}

export const PerformanceTrackingSection: React.FC<PerformanceTrackingSectionProps> = ({
  campaignId,
  recommendations,
  performanceLogs,
  onLogged,
}) => {
  const testableCreators = recommendations.filter((r) => r.allocation_tier !== 'rejected');
  const [creatorId, setCreatorId] = useState(testableCreators[0]?.creator_id || '');
  const [actualViews, setActualViews] = useState(76000);
  const [actualEr, setActualEr] = useState(6.2);
  const [actualConv, setActualConv] = useState(54);
  const [actualSpend, setActualSpend] = useState(65000);
  const [notes, setNotes] = useState('Campus morning SPF reel performed strongly in student saves.');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (testableCreators.length > 0 && !testableCreators.find((c) => c.creator_id === creatorId)) {
      setCreatorId(testableCreators[0].creator_id);
      setActualSpend(testableCreators[0].simulated_cost_inr);
      setActualViews(Math.round(testableCreators[0].pred_central * 1.12));
    }
  }, [recommendations]);

  const handleCreatorChange = (id: string) => {
    setCreatorId(id);
    const found = recommendations.find((r) => r.creator_id === id);
    if (found) {
      setActualSpend(found.simulated_cost_inr);
      setActualViews(Math.round(found.pred_central * 1.12));
    }
  };

  const fillOutperformSample = () => {
    const found = recommendations.find((r) => r.creator_id === creatorId);
    if (!found) return;
    setActualViews(Math.round(found.pred_high * 1.06));
    setActualEr(Number((found.avg_engagement_rate + 0.9).toFixed(1)));
    setActualConv(Math.round((found.pred_high * 0.0009)));
    setActualSpend(found.simulated_cost_inr);
    setNotes('Outperformed central ML forecast on student saves and link clicks.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorId) return;
    setSubmitting(true);
    setSuccessMsg(null);
    try {
      const res = await api.logPerformance(campaignId, {
        creator_id: creatorId,
        actual_views: actualViews,
        actual_engagement_rate: actualEr,
        actual_conversions: actualConv,
        actual_spend_inr: actualSpend,
        notes,
      });
      setSuccessMsg(
        `Logged test result for ${creatorId} (${res.prediction_error_pct >= 0 ? '+' : ''}${res.prediction_error_pct}% vs ML central estimate).`
      );
      onLogged();
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = performanceLogs
    .slice()
    .reverse()
    .map((l) => ({
      name: l.creator_id,
      Historical: l.historical_avg_views,
      Predicted: l.predicted_central,
      Actual: l.actual_views,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Performance Tracking</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Record actual test-post outcomes to compute ML prediction error and update campaign spend.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Log Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <PlusCircle className="w-4 h-4 text-cyan-400" />
              <span>Log Test-Post Result</span>
            </div>
            <button
              type="button"
              onClick={fillOutperformSample}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-purple-600/20 border border-purple-500/30 text-purple-200 hover:bg-purple-600/35 flex items-center gap-1"
            >
              <Wand2 className="w-3 h-3" /> Demo Fill
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Creator</label>
            <select
              value={creatorId}
              onChange={(e) => handleCreatorChange(e.target.value)}
              className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2.5 text-xs text-white"
            >
              {testableCreators.map((c) => (
                <option key={c.creator_id} value={c.creator_id}>
                  {c.handle_anon} ({c.allocation_tier}) — ML Pred: {formatCompact(c.pred_central)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Actual Views</label>
              <input
                type="number"
                min={0}
                required
                value={actualViews}
                onChange={(e) => setActualViews(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Actual ER (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                required
                value={actualEr}
                onChange={(e) => setActualEr(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Conversions</label>
              <input
                type="number"
                min={0}
                required
                value={actualConv}
                onChange={(e) => setActualConv(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Actual Spend (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={actualSpend}
                onChange={(e) => setActualSpend(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Observation Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>

          {successMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !creatorId}
            className="w-full py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Record Actual Performance
          </button>
        </form>

        {/* Comparison Chart */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" />
              <h2 className="font-display text-base font-semibold text-white">
                Predicted vs Actual vs Historical Average
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <ProvenanceBadge kind="ml" />
              <ProvenanceBadge kind="actual" />
            </div>
          </div>

          {chartData.length > 0 ? (
            <div className="flex-1 min-h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => formatCompact(v)} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#070b1c', borderColor: 'rgba(139,92,246,0.4)', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Historical" fill="#475569" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Predicted" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-slate-400 text-center px-6">
              No test-post results logged yet. Submit a creator's actual test-post metrics on the left to compare against ML forecasts.
            </div>
          )}
        </div>
      </div>

      {/* Logged Results Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Logged Test-Post Results ({performanceLogs.length})</span>
          <ProvenanceBadge kind="actual" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[10px] uppercase text-slate-400 bg-white/[0.02]">
                <th className="py-3 px-4">Creator</th>
                <th className="py-3 px-3">Historical Avg</th>
                <th className="py-3 px-3">ML Predicted</th>
                <th className="py-3 px-3">Actual Views</th>
                <th className="py-3 px-3">Prediction Error</th>
                <th className="py-3 px-3">Spend / Conv</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] tabular-nums">
              {performanceLogs.map((l) => (
                <tr key={l.id} className="hover:bg-white/[0.025]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                      <span className="font-semibold text-white">{l.display_name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-300">{l.historical_avg_views.toLocaleString()}</td>
                  <td className="py-3 px-3 text-purple-300">{l.predicted_central.toLocaleString()}</td>
                  <td className="py-3 px-3 font-semibold text-cyan-300">{l.actual_views.toLocaleString()}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        l.prediction_error_pct >= 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {l.prediction_error_pct >= 0 ? '+' : ''}
                      {l.prediction_error_pct}%
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-300">
                    {formatINR(l.actual_spend_inr)} • {l.actual_conversions} conv
                  </td>
                  <td className="py-3 px-4 text-slate-400">{l.notes || '—'}</td>
                </tr>
              ))}
              {performanceLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No performance logs recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
