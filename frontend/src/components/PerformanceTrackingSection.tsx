import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  PlusCircle,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clock,
  RefreshCw,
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
import type { CreatorRecommendation, NavSection, PerformanceLog } from '../types';
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface PerformanceTrackingSectionProps {
  campaignId: number;
  recommendations: CreatorRecommendation[];
  performanceLogs: PerformanceLog[];
  onLogged: () => void;
  onNavigate?: (section: NavSection) => void;
}

export const PerformanceTrackingSection: React.FC<PerformanceTrackingSectionProps> = ({
  campaignId,
  recommendations,
  performanceLogs,
  onLogged,
  onNavigate,
}) => {
  // Only creators who actually received Tranche 1 funding are eligible for test-post tracking
  const eligibleCreators = useMemo(
    () =>
      recommendations.filter(
        (r) => r.allocation_tier === 'testing' && r.initial_allocation_inr > 0
      ),
    [recommendations]
  );

  const logsByCreator = useMemo(() => {
    const map = new Map<string, PerformanceLog>();
    for (const log of performanceLogs) {
      if (!map.has(log.creator_id)) {
        map.set(log.creator_id, log);
      }
    }
    return map;
  }, [performanceLogs]);

  const awaitingCreators = useMemo(
    () => eligibleCreators.filter((c) => !logsByCreator.has(c.creator_id)),
    [eligibleCreators, logsByCreator]
  );

  const [creatorId, setCreatorId] = useState(
    awaitingCreators[0]?.creator_id || eligibleCreators[0]?.creator_id || ''
  );
  const [actualViews, setActualViews] = useState('');
  const [actualEr, setActualEr] = useState('');
  const [actualConv, setActualConv] = useState('0');
  const [actualSpend, setActualSpend] = useState('');
  const [notes, setNotes] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedLog = creatorId ? logsByCreator.get(creatorId) : undefined;
  const isDuplicate = Boolean(selectedLog) && !replaceExisting;

  useEffect(() => {
    if (eligibleCreators.length === 0) {
      setCreatorId('');
      return;
    }
    const stillValid = eligibleCreators.some((c) => c.creator_id === creatorId);
    if (!stillValid) {
      const next = awaitingCreators[0] || eligibleCreators[0];
      setCreatorId(next.creator_id);
      setActualSpend(
        next.initial_allocation_inr > 0 ? String(next.initial_allocation_inr) : ''
      );
      setReplaceExisting(false);
    } else if (!actualSpend) {
      const current = eligibleCreators.find((c) => c.creator_id === creatorId);
      if (current && current.initial_allocation_inr > 0) {
        setActualSpend(String(current.initial_allocation_inr));
      }
    }
  }, [eligibleCreators, awaitingCreators, creatorId]);

  const handleCreatorChange = (id: string) => {
    setCreatorId(id);
    setSuccessMsg(null);
    setErrorMsg(null);
    setReplaceExisting(false);
    const found = eligibleCreators.find((r) => r.creator_id === id);
    const existing = logsByCreator.get(id);
    if (existing) {
      setActualViews(String(existing.actual_views));
      setActualEr(String(existing.actual_engagement_rate));
      setActualConv(String(existing.actual_conversions));
      setActualSpend(String(existing.actual_spend_inr));
      setNotes(existing.notes || '');
    } else {
      setActualViews('');
      setActualEr('');
      setActualConv('0');
      setNotes('');
      setActualSpend(
        found && found.initial_allocation_inr > 0 ? String(found.initial_allocation_inr) : ''
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatorId) return;

    if (isDuplicate) {
      setErrorMsg('A test-post result is already recorded for this creator. Enable "Update existing result" to revise it.');
      return;
    }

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
        replace_existing: replaceExisting,
      });
      const creatorName =
        eligibleCreators.find((c) => c.creator_id === creatorId)?.display_name || creatorId;
      setSuccessMsg(
        `${res.status === 'updated' ? 'Updated' : 'Recorded'} test result for ${creatorName} (${
          res.prediction_error_pct >= 0 ? '+' : ''
        }${res.prediction_error_pct}% vs ML estimate) and refreshed Tranche 2 proposal.`
      );
      setReplaceExisting(false);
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

  const lastUpdated = performanceLogs[0]?.logged_at
    ? new Date(performanceLogs[0].logged_at).toLocaleString()
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#172B4D]">Performance Tracking</h1>
          <p className="text-sm text-[#4A5B78] mt-0.5">
            Record verified Tranche 1 test-post outcomes to compute ML error and refresh Tranche 2 reallocation.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {lastUpdated && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4A5B78]">
              <Clock className="w-3.5 h-3.5 text-[#159A8C]" />
              Last updated: {lastUpdated}
            </span>
          )}
          {performanceLogs.length > 0 && onNavigate && (
            <button
              onClick={() => onNavigate('reallocation')}
              className="px-3.5 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Review Reallocation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tranche 1 Eligibility & Status Strip */}
      {eligibleCreators.length === 0 ? (
        <div className="surface-card rounded-2xl p-6 border-[#E7B85B]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#172B4D]">No Tranche 1 Funded Creators Yet</div>
            <p className="text-xs text-[#4A5B78] max-w-2xl">
              Only creators funded in Tranche 1 (Initial Testing) are eligible for test-post tracking. Run the AI Agents or assign creator pricing in Budget Allocation first.
            </p>
          </div>
          {onNavigate && (
            <button
              onClick={() => onNavigate('budget')}
              className="px-4 py-2 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Go to Budget Allocation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="surface-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#172B4D]">
              Tranche 1 Testing Cohort ({eligibleCreators.length - awaitingCreators.length} of{' '}
              {eligibleCreators.length} logged)
            </span>
            <span className="text-[11px] text-[#4A5B78]">
              {awaitingCreators.length > 0
                ? `${awaitingCreators.length} creator(s) still awaiting test-post results`
                : 'All Tranche 1 creators have recorded results'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {eligibleCreators.map((c) => {
              const logged = logsByCreator.has(c.creator_id);
              const active = c.creator_id === creatorId;
              return (
                <button
                  key={c.creator_id}
                  type="button"
                  onClick={() => handleCreatorChange(c.creator_id)}
                  className={`px-3 py-1.5 rounded-xl text-xs border inline-flex items-center gap-2 transition ${
                    active
                      ? 'border-[#159A8C]/50 bg-[#159A8C]/12 text-[#172B4D]'
                      : 'border-[#E2DDD2] bg-[#F7F5F0] text-[#4A5B78] hover:text-[#172B4D]'
                  }`}
                >
                  <span className="font-medium">{c.display_name}</span>
                  <span className="text-[10px] text-[#76859E] tabular-nums">
                    {formatINR(c.initial_allocation_inr)}
                  </span>
                  {logged ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#159A8C]/15 text-[#159A8C] text-[10px] font-semibold">
                      Logged
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-[#E7B85B]/20 text-[#8A6112] text-[10px] font-semibold">
                      Awaiting
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
              <PlusCircle className="w-4 h-4 text-[#159A8C]" />
              <span>Log Test-Post Result</span>
            </div>
            <ProvenanceBadge kind="actual" text="Verified Input" />
          </div>

          <div>
            <label className="block text-xs text-[#4A5B78] mb-1.5">Tranche 1 Creator</label>
            <select
              value={creatorId}
              onChange={(e) => handleCreatorChange(e.target.value)}
              disabled={eligibleCreators.length === 0}
              className="w-full input-dark rounded-xl px-3 py-2.5 text-xs disabled:opacity-50"
            >
              {eligibleCreators.length === 0 ? (
                <option value="">No Tranche 1 funded creators available</option>
              ) : (
                eligibleCreators.map((c) => {
                  const hasLog = logsByCreator.has(c.creator_id);
                  return (
                    <option key={c.creator_id} value={c.creator_id}>
                      {c.display_name} ({hasLog ? 'Logged' : 'Awaiting'}) — ML Pred:{' '}
                      {formatCompact(c.pred_central)}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {selectedLog && (
            <div className="p-3 rounded-xl bg-[#E7B85B]/15 border border-[#E7B85B]/45 flex items-center justify-between gap-3 text-xs">
              <span className="text-[#734F0E] text-[11px]">
                Already logged ({formatCompact(selectedLog.actual_views)} views).
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#172B4D] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="accent-[#159A8C]"
                />
                <span>Update existing</span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <label className="block text-xs text-[#4A5B78] mb-1">Actual Views</label>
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
              <label className="block text-xs text-[#4A5B78] mb-1">Actual ER (%)</label>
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
              <label className="block text-xs text-[#4A5B78] mb-1">Conversions</label>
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
              <label className="block text-xs text-[#4A5B78] mb-1">Actual Spend (INR)</label>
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
            <label className="block text-xs text-[#4A5B78] mb-1">Observation Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional campaign observation or link-click summary"
              className="w-full input-dark rounded-xl px-3 py-2 text-xs"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#F08A72]/12 border border-[#F08A72]/40 text-xs text-[#B5472E] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-[#159A8C]/10 border border-[#159A8C]/30 text-xs text-[#0F766B] space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#159A8C]" />
                <span>{successMsg}</span>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('reallocation')}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#159A8C] hover:underline"
                >
                  <span>Open Adaptive Reallocation</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !creatorId || isDuplicate}
            className="w-full py-2.5 rounded-xl text-xs btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : replaceExisting ? (
              <RefreshCw className="w-4 h-4" />
            ) : null}
            <span>{replaceExisting ? 'Update Recorded Performance' : 'Record Actual Performance'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#159A8C]" />
              <h2 className="font-display text-base font-semibold text-[#172B4D]">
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" />
                  <XAxis dataKey="name" stroke="#4A5B78" fontSize={12} />
                  <YAxis stroke="#4A5B78" fontSize={11} tickFormatter={(v) => formatCompact(v)} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2DDD2', color: '#172B4D', borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Historical" fill="#D5CFC2" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Predicted" fill="#8FA2C2" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#159A8C" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-[#4A5B78] text-center px-6">
              No test-post results logged yet. Submit a Tranche 1 creator&apos;s actual metrics on the left.
            </div>
          )}
        </div>
      </div>

      {/* Logged Results */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#172B4D]">Logged Test-Post Results ({performanceLogs.length})</span>
          <ProvenanceBadge kind="actual" />
        </div>
        <div className="sm:hidden divide-y divide-[#E2DDD2]">
          {performanceLogs.map((l) => (
            <div key={l.id} className="p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                  <span className="font-semibold text-[#172B4D] truncate">{l.display_name}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md font-semibold shrink-0 text-[11px] ${
                    l.prediction_error_pct >= 0
                      ? 'bg-[#159A8C]/12 text-[#159A8C]'
                      : 'bg-[#F08A72]/15 text-[#B5472E]'
                  }`}
                >
                  {l.prediction_error_pct >= 0 ? '+' : ''}
                  {l.prediction_error_pct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <div className="text-[#76859E] text-[10px]">Hist. Avg</div>
                  <div className="text-[#4A5B78]">{l.historical_avg_views.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[#76859E] text-[10px]">ML Pred.</div>
                  <div className="text-[#172B4D]">{l.predicted_central.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[#76859E] text-[10px]">Actual</div>
                  <div className="text-[#159A8C] font-semibold">{l.actual_views.toLocaleString()}</div>
                </div>
              </div>
              <div className="text-[11px] text-[#4A5B78]">
                {formatINR(l.actual_spend_inr)} • {l.actual_conversions} conv
              </div>
              {l.notes && <p className="text-[11px] text-[#4A5B78] leading-relaxed">{l.notes}</p>}
            </div>
          ))}
          {performanceLogs.length === 0 && (
            <div className="py-8 text-center text-xs text-[#76859E]">No performance logs recorded yet.</div>
          )}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD2] text-[10px] uppercase text-[#4A5B78] bg-[#F7F5F0]">
                <th className="py-3 px-4">Creator</th>
                <th className="py-3 px-3">Historical Avg</th>
                <th className="py-3 px-3">ML Predicted</th>
                <th className="py-3 px-3">Actual Views</th>
                <th className="py-3 px-3">Prediction Error</th>
                <th className="py-3 px-3">Spend / Conv</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] tabular-nums">
              {performanceLogs.map((l) => (
                <tr key={l.id} className="hover:bg-[#EFECE4]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <CreatorAvatar name={l.display_name} photoUrl={l.photo_url} size="sm" />
                      <span className="font-semibold text-[#172B4D]">{l.display_name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[#4A5B78]">{l.historical_avg_views.toLocaleString()}</td>
                  <td className="py-3 px-3 text-[#172B4D]">{l.predicted_central.toLocaleString()}</td>
                  <td className="py-3 px-3 font-semibold text-[#159A8C]">{l.actual_views.toLocaleString()}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-md font-semibold ${
                        l.prediction_error_pct >= 0
                          ? 'bg-[#159A8C]/12 text-[#159A8C]'
                          : 'bg-[#F08A72]/15 text-[#B5472E]'
                      }`}
                    >
                      {l.prediction_error_pct >= 0 ? '+' : ''}
                      {l.prediction_error_pct}%
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#4A5B78]">
                    {formatINR(l.actual_spend_inr)} • {l.actual_conversions} conv
                  </td>
                  <td className="py-3 px-4 text-[#4A5B78] max-w-xs truncate">{l.notes}</td>
                </tr>
              ))}
              {performanceLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#76859E]">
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
