import React, { useState, useEffect } from 'react';
import { Activity, PlusCircle, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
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
  const [actualViews, setActualViews] = useState('');
  const [actualEr, setActualEr] = useState('');
  const [actualConv, setActualConv] = useState('0');
  const [actualSpend, setActualSpend] = useState(
    testableCreators[0]?.simulated_cost_inr ? String(testableCreators[0].simulated_cost_inr) : ''
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (testableCreators.length > 0 && !testableCreators.find((c) => c.creator_id === creatorId)) {
      setCreatorId(testableCreators[0].creator_id);
      setActualSpend(
        testableCreators[0].simulated_cost_inr > 0 ? String(testableCreators[0].simulated_cost_inr) : ''
      );
    }
  }, [recommendations]);

  const handleCreatorChange = (id: string) => {
    setCreatorId(id);
    const found = recommendations.find((r) => r.creator_id === id);
    if (found && found.simulated_cost_inr > 0) {
      setActualSpend(String(found.simulated_cost_inr));
    } else {
      setActualSpend('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorId) return;
    const viewsNum = Number(actualViews);
    const erNum = Number(actualEr);
    const convNum = Number(actualConv || 0);
    const spendNum = Number(actualSpend);

    if (Number.isNaN(viewsNum) || viewsNum < 0 || actualViews.trim() === '') {
      setErrorMsg('Enter a valid non-negative actual views count.');
      return;
    }
    if (Number.isNaN(erNum) || erNum < 0 || erNum > 100 || actualEr.trim() === '') {
      setErrorMsg('Enter a valid actual engagement rate between 0 and 100%.');
      return;
    }
    if (Number.isNaN(spendNum) || spendNum < 0 || actualSpend.trim() === '') {
      setErrorMsg('Enter the actual spend in INR.');
      return;
    }

    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await api.logPerformance(campaignId, {
        creator_id: creatorId,
        actual_views: Math.round(viewsNum),
        actual_engagement_rate: erNum,
        actual_conversions: Math.max(0, Math.round(convNum)),
        actual_spend_inr: spendNum,
        notes: notes.trim(),
      });
      setSuccessMsg(
        `Logged test result for ${creatorId} (${res.prediction_error_pct >= 0 ? '+' : ''}${res.prediction_error_pct}% vs ML central estimate).`
      );
      setActualViews('');
      setActualEr('');
      setActualConv('0');
      setNotes('');
      onLogged();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to record actual performance.');
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = performanceLogs
    .slice()
    .reverse()
    .map((l) => ({
      name: l.display_name.length > 14 ? `${l.display_name.slice(0, 13)}…` : l.display_name,
      Historical: l.historical_avg_views,
      Predicted: l.predicted_central,
      Actual: l.actual_views,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Performance Tracking</h1>
        <p className="text-sm text-[#9ca3af] mt-0.5">
          Record actual test-post outcomes to compute ML prediction error and update campaign spend.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              <span>Log Test-Post Result</span>
            </div>
            <ProvenanceBadge kind="actual" text="Verified Input" />
          </div>

          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">Creator</label>
            <select
              value={creatorId}
              onChange={(e) => handleCreatorChange(e.target.value)}
              className="w-full input-dark rounded-xl px-3 py-2.5 text-xs"
            >
              {testableCreators.map((c) => (
                <option key={c.creator_id} value={c.creator_id}>
                  {c.display_name} ({c.allocation_tier}) — ML Pred: {formatCompact(c.pred_central)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Actual Views</label>
              <input
                type="number"
                min={0}
                required
                value={actualViews}
                onChange={(e) => setActualViews(e.target.value)}
                placeholder="e.g. 64500"
                className="w-full input-dark rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Actual ER (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                required
                value={actualEr}
                onChange={(e) => setActualEr(e.target.value)}
                placeholder="e.g. 5.4"
                className="w-full input-dark rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Conversions</label>
              <input
                type="number"
                min={0}
                required
                value={actualConv}
                onChange={(e) => setActualConv(e.target.value)}
                className="w-full input-dark rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1">Actual Spend (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={actualSpend}
                onChange={(e) => setActualSpend(e.target.value)}
                placeholder="e.g. 50000"
                className="w-full input-dark rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">Observation Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional campaign observation or link-click summary"
              className="w-full input-dark rounded-xl px-3 py-2 text-xs"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/25 text-xs text-green-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !creatorId}
            className="w-full py-2.5 rounded-xl text-xs btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Record Actual Performance
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-green-400" />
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#232936" />
                  <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} />
                  <YAxis stroke="#9ca3af" fontSize={11} tickFormatter={(v) => formatCompact(v)} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#131720', borderColor: '#232936', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Historical" fill="#374151" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Predicted" fill="#6b7280" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-[#9ca3af] text-center px-6">
              No test-post results logged yet. Submit a creator's actual test-post metrics on the left.
            </div>
          )}
        </div>
      </div>

      {/* Logged Results */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#232936] flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-white">Logged Test-Post Results ({performanceLogs.length})</span>
          <ProvenanceBadge kind="actual" />
        </div>
        <div className="sm:hidden divide-y divide-[#232936]">
          {performanceLogs.map((l) => (
            <div key={l.id} className="p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                  <span className="font-semibold text-white truncate">{l.display_name}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md font-semibold shrink-0 text-[11px] ${
                    l.prediction_error_pct >= 0
                      ? 'bg-green-500/12 text-green-400'
                      : 'bg-rose-500/12 text-rose-300'
                  }`}
                >
                  {l.prediction_error_pct >= 0 ? '+' : ''}
                  {l.prediction_error_pct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <div className="text-[#6b7280] text-[10px]">Hist. Avg</div>
                  <div className="text-[#9ca3af]">{l.historical_avg_views.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[#6b7280] text-[10px]">ML Pred.</div>
                  <div className="text-[#d1d5db]">{l.predicted_central.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[#6b7280] text-[10px]">Actual</div>
                  <div className="text-green-400 font-semibold">{l.actual_views.toLocaleString()}</div>
                </div>
              </div>
              <div className="text-[11px] text-[#9ca3af]">
                {formatINR(l.actual_spend_inr)} • {l.actual_conversions} conv
              </div>
              {l.notes && <p className="text-[11px] text-[#9ca3af] leading-relaxed">{l.notes}</p>}
            </div>
          ))}
          {performanceLogs.length === 0 && (
            <div className="py-8 text-center text-xs text-[#6b7280]">No performance logs recorded yet.</div>
          )}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#232936] text-[10px] uppercase text-[#9ca3af] bg-[#0f131a]">
                <th className="py-3 px-4">Creator</th>
                <th className="py-3 px-3">Historical Avg</th>
                <th className="py-3 px-3">ML Predicted</th>
                <th className="py-3 px-3">Actual Views</th>
                <th className="py-3 px-3">Prediction Error</th>
                <th className="py-3 px-3">Spend / Conv</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232936] tabular-nums">
              {performanceLogs.map((l) => (
                <tr key={l.id} className="hover:bg-[#181d28]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                      <span className="font-semibold text-white">{l.display_name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#9ca3af]">{l.historical_avg_views.toLocaleString()}</td>
                  <td className="py-3 px-3 text-[#d1d5db]">{l.predicted_central.toLocaleString()}</td>
                  <td className="py-3 px-3 font-semibold text-green-400">{l.actual_views.toLocaleString()}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        l.prediction_error_pct >= 0
                          ? 'bg-green-500/12 text-green-400'
                          : 'bg-rose-500/12 text-rose-300'
                      }`}
                    >
                      {l.prediction_error_pct >= 0 ? '+' : ''}
                      {l.prediction_error_pct}%
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#9ca3af]">
                    {formatINR(l.actual_spend_inr)} • {l.actual_conversions} conv
                  </td>
                  <td className="py-3 px-4 text-[#9ca3af]">{l.notes || '—'}</td>
                </tr>
              ))}
              {performanceLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#6b7280]">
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
