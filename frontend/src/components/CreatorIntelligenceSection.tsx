import React, { useState, useEffect } from 'react';
import { Info, Filter, AlertTriangle, Search, GitCompare, CheckCircle2, X, TrendingUp, Loader2 } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip } from 'recharts';
import type { CreatorRecommendation } from '../types';
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface CreatorIntelligenceSectionProps {
  campaignId: number;
  recommendations: CreatorRecommendation[];
  onUpdated: () => void;
}

export const CreatorIntelligenceSection: React.FC<CreatorIntelligenceSectionProps> = ({
  campaignId,
  recommendations,
  onUpdated,
}) => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'testing' | 'reserved' | 'rejected'>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [selected, setSelected] = useState<CreatorRecommendation | null>(recommendations[0] || null);
  const [inspectorTab, setInspectorTab] = useState<'summary' | 'history' | 'controls'>('summary');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [posts, setPosts] = useState<{ post_date: string; views: number; engagement_rate: number; roas: number }[]>([]);
  const [overriding, setOverriding] = useState(false);

  useEffect(() => {
    if (selected) {
      const updated = recommendations.find((r) => r.creator_id === selected.creator_id);
      if (updated) setSelected(updated);
      api.getCreatorPosts(selected.creator_id).then(setPosts).catch(() => setPosts([]));
    }
  }, [selected?.creator_id, recommendations]);

  const filtered = recommendations.filter((r) => {
    if (tierFilter !== 'all' && r.allocation_tier !== tierFilter) return false;
    if (riskFilter !== 'all' && r.risk_level !== riskFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.handle_anon.toLowerCase().includes(q) ||
        r.display_name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.creator_id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const toggleCompare = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleOverride = async (tier: 'testing' | 'reserved' | 'rejected') => {
    if (!selected) return;
    setOverriding(true);
    try {
      await api.overrideCreatorTier(campaignId, selected.creator_id, tier);
      onUpdated();
    } finally {
      setOverriding(false);
    }
  };

  const compared = compareIds
    .map((id) => recommendations.find((r) => r.creator_id === id))
    .filter(Boolean) as CreatorRecommendation[];

  const riskBadge = (level: string) => {
    if (level === 'low') return 'bg-green-500/10 text-green-400 border-green-500/25';
    if (level === 'medium') return 'bg-amber-500/10 text-amber-300 border-amber-500/25';
    return 'bg-rose-500/10 text-rose-300 border-rose-500/25';
  };

  const tierBadge = (tier: string) => {
    if (tier === 'testing') return 'bg-green-500/12 text-green-400 border-green-500/30';
    if (tier === 'reserved') return 'bg-slate-800 text-slate-200 border-[#333c4f]';
    return 'bg-rose-500/10 text-rose-300 border-rose-500/25';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Creator Intelligence</h1>
          <p className="text-sm text-[#9ca3af] mt-0.5">
            Compare ML forecasts, inspect historical performance, and adjust creator tiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creator..."
              className="input-dark rounded-xl pl-8 pr-3 py-1.5 text-xs placeholder-[#6b7280]"
            />
          </div>

          <Filter className="w-4 h-4 text-[#6b7280] ml-1" />
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as any)}
            className="input-dark rounded-xl px-3 py-1.5 text-xs"
          >
            <option value="all">All Tiers ({recommendations.length})</option>
            <option value="testing">Tranche 1 Testing</option>
            <option value="reserved">Tranche 2 Reserved</option>
            <option value="rejected">Not Recommended</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as any)}
            className="input-dark rounded-xl px-3 py-1.5 text-xs"
          >
            <option value="all">All Risk Levels</option>
            <option value="low">Low Risk Only</option>
            <option value="medium">Medium Risk</option>
            <option value="high">High Risk Flagged</option>
          </select>
        </div>
      </div>

      {/* Side-by-Side Comparison Strip */}
      {compared.length > 0 && (
        <div className="surface-card rounded-2xl p-4 border-green-500/30">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-green-400">
              <GitCompare className="w-4 h-4" />
              <span>Side-by-Side Comparison ({compared.length}/2 selected)</span>
            </div>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs text-[#9ca3af] hover:text-white flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {compared.map((c) => (
              <div key={c.creator_id} className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="md" />
                  <div>
                    <div className="font-semibold text-white">
                      {c.display_name} <span className="text-[#6b7280] font-normal">({c.creator_id})</span>
                    </div>
                    <div className="text-[11px] text-[#9ca3af] mt-0.5">
                      ML: {formatCompact(c.pred_low)}–<span className="text-green-400 font-semibold">{formatCompact(c.pred_central)}</span>–{formatCompact(c.pred_high)} • Conf {Math.round(c.model_confidence * 100)}%
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-white">{c.decision_score}/100</div>
                  <div className="text-[11px] text-amber-300">{formatINR(c.simulated_cost_inr)} (sim.)</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Mobile Cards (360px) & Desktop Table */}
        <div className="xl:col-span-8 surface-card rounded-2xl overflow-hidden">
          <div className="sm:hidden divide-y divide-[#232936]">
            {filtered.map((r) => {
              const isSel = selected?.creator_id === r.creator_id;
              const isCmp = compareIds.includes(r.creator_id);
              return (
                <div
                  key={r.creator_id}
                  onClick={() => setSelected(r)}
                  className={`p-4 space-y-3 cursor-pointer transition ${
                    isSel ? 'bg-green-500/[0.08]' : 'hover:bg-[#181d28]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreatorAvatar name={r.display_name} photoUrl={r.photo_url} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{r.display_name}</div>
                        <div className="text-[11px] text-[#9ca3af] truncate">
                          {r.creator_id} • {r.platform} • {Math.round(r.audience_relevance * 100)}% fit
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => toggleCompare(r.creator_id, e)}
                      title="Compare creator"
                      className={`px-2 py-1 rounded-lg border text-[10px] font-medium shrink-0 transition ${
                        isCmp
                          ? 'bg-green-500 border-green-400 text-[#07120b]'
                          : 'border-[#333c4f] text-[#9ca3af] hover:border-green-400'
                      }`}
                    >
                      {isCmp ? '✓ Cmp' : '+ Cmp'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Hist. Avg</div>
                      <div className="text-[#f3f4f6] font-medium">{formatCompact(r.avg_views)}</div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">ML Forecast</div>
                      <div className="text-green-400 font-semibold">{formatCompact(r.pred_central)}</div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Cost (Sim.)</div>
                      <div className="text-[#f3f4f6] font-medium">{formatINR(r.simulated_cost_inr)}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${riskBadge(r.risk_level)}`}>
                        {r.risk_level} risk
                      </span>
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-[9px] font-semibold uppercase ${tierBadge(r.allocation_tier)}`}>
                        {r.allocation_tier}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-white tabular-nums">{r.decision_score}/100</span>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-10 text-center text-xs text-[#9ca3af]">
                No creators match the selected filters.
              </div>
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232936] text-[10px] uppercase tracking-wider text-[#9ca3af] bg-[#0f131a]">
                  <th className="py-3.5 px-3 w-10">Cmp</th>
                  <th className="py-3.5 px-3">Creator</th>
                  <th className="py-3.5 px-3">Hist. Avg</th>
                  <th className="py-3.5 px-3">ML Forecast</th>
                  <th className="py-3.5 px-3">Cost (Sim.)</th>
                  <th className="py-3.5 px-3">Risk</th>
                  <th className="py-3.5 px-4 text-right">Score / Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232936] text-xs">
                {filtered.map((r) => {
                  const isSel = selected?.creator_id === r.creator_id;
                  const isCmp = compareIds.includes(r.creator_id);
                  return (
                    <tr
                      key={r.creator_id}
                      onClick={() => setSelected(r)}
                      className={`cursor-pointer transition ${
                        isSel ? 'bg-green-500/[0.08]' : 'hover:bg-[#181d28]'
                      }`}
                    >
                      <td className="py-3.5 px-3">
                        <button
                          onClick={(e) => toggleCompare(r.creator_id, e)}
                          title="Compare creator"
                          className={`w-5 h-5 rounded border flex items-center justify-center transition ${
                            isCmp
                              ? 'bg-green-500 border-green-400 text-[#07120b]'
                              : 'border-[#333c4f] text-transparent hover:border-green-400'
                          }`}
                        >
                          ✓
                        </button>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <CreatorAvatar name={r.display_name} photoUrl={r.photo_url} size="sm" />
                          <div>
                            <div className="font-semibold text-white">{r.display_name}</div>
                            <div className="text-[11px] text-[#9ca3af]">
                              {r.creator_id} • {r.platform} • {Math.round(r.audience_relevance * 100)}% fit
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-[#f3f4f6]">{formatCompact(r.avg_views)}</div>
                        <div className="text-[10px] text-[#6b7280]">{r.avg_engagement_rate}% ER</div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="font-semibold text-green-400">
                          {formatCompact(r.pred_central)} views
                        </div>
                        <div className="text-[10px] text-[#9ca3af]">
                          {formatCompact(r.pred_low)} – {formatCompact(r.pred_high)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-[#f3f4f6]">{formatINR(r.simulated_cost_inr)}</div>
                        <span className="text-[10px] text-amber-300/80">Simulated</span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${riskBadge(r.risk_level)}`}>
                          {r.risk_level}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <div className="font-semibold text-white">{r.decision_score}/100</div>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-md border text-[9px] font-semibold uppercase ${tierBadge(r.allocation_tier)}`}>
                          {r.allocation_tier}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#9ca3af]">
                      No creators match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Clean Tabbed Detail Drawer */}
        <div className="xl:col-span-4 surface-card rounded-2xl p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CreatorAvatar name={selected.display_name} photoUrl={selected.photo_url} size="lg" ringClass="ring-green-500/40" />
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase mb-1 ${tierBadge(selected.allocation_tier)}`}>
                      {selected.allocation_tier}
                    </span>
                    <h2 className="font-display text-base font-semibold text-white leading-tight">
                      {selected.display_name}
                    </h2>
                    <p className="text-xs text-[#9ca3af]">
                      {selected.category} • {selected.location_focus}
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-xl font-display font-bold text-green-400">
                    {selected.decision_score}
                  </div>
                  <div className="text-[10px] text-[#6b7280] uppercase">Score</div>
                </div>
              </div>

              {/* Inspector Tabs */}
              <div className="grid grid-cols-3 gap-1 bg-[#0c0f14] border border-[#232936] rounded-xl p-1 text-[11px]">
                {(['summary', 'history', 'controls'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setInspectorTab(tab)}
                    className={`py-1.5 rounded-lg font-medium capitalize transition ${
                      inspectorTab === tab
                        ? 'bg-green-500/15 text-green-400'
                        : 'text-[#9ca3af] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {inspectorTab === 'summary' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">ML View Interval</span>
                      <ProvenanceBadge kind="ml" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#9ca3af] tabular-nums">
                      <span>Low: {formatCompact(selected.pred_low)}</span>
                      <span className="text-green-400 font-semibold">Central: {formatCompact(selected.pred_central)}</span>
                      <span>High: {formatCompact(selected.pred_high)}</span>
                    </div>
                    <div className="relative h-2 rounded-full bg-[#1e2432] overflow-hidden">
                      <div className="absolute inset-y-0 left-[15%] right-[15%] bg-green-500/75 rounded-full" />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <Info className="w-4 h-4 text-green-400" />
                      <span>AI Decision Explanation</span>
                    </div>
                    <p className="text-[#9ca3af] leading-relaxed">{selected.reasoning}</p>
                  </div>

                  {selected.risk_flags.length > 0 ? (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Auditor Risk Flags</span>
                      </div>
                      <ul className="list-disc list-inside text-xs text-amber-200/90 space-y-1">
                        {selected.risk_flags.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/25 flex items-center gap-2 text-xs text-green-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Passed Campaign Auditor checks.</span>
                    </div>
                  )}
                </div>
              )}

              {inspectorTab === 'history' && (
                <div className="space-y-3">
                  {posts.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936]">
                      <div className="flex items-center justify-between text-[11px] mb-2">
                        <span className="flex items-center gap-1 font-semibold text-white">
                          <TrendingUp className="w-3.5 h-3.5 text-green-400" />
                          Last 12 Posts (Actual Views)
                        </span>
                        <ProvenanceBadge kind="actual" text="SQLite" />
                      </div>
                      <div className="h-28">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={posts}>
                            <Tooltip
                              formatter={(v: any) => `${Number(v).toLocaleString()} views`}
                              contentStyle={{ backgroundColor: '#131720', borderColor: '#232936', borderRadius: '8px', fontSize: '11px' }}
                            />
                            <Area type="monotone" dataKey="views" stroke="#22c55e" fill="#22c55e" fillOpacity={0.18} strokeWidth={2} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                      <div className="text-[#9ca3af]">Model Confidence</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {Math.round(selected.model_confidence * 100)}%
                      </div>
                      <div className="text-[10px] text-[#6b7280]">±{selected.uncertainty_pct}% spread</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                      <div className="text-[#9ca3af]">Trend Relevance</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {Math.round(selected.trend_relevance * 100)}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                      <div className="text-[#9ca3af]">Hist. Reliability</div>
                      <div className="text-base font-semibold text-green-400 mt-0.5">
                        {Math.round(selected.historical_reliability * 100)}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                      <div className="text-[#9ca3af]">Brand Suitability</div>
                      <div className="text-base font-semibold text-white mt-0.5">
                        {Math.round(selected.brand_suitability * 100)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {inspectorTab === 'controls' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>Manager Tier Override</span>
                      {overriding && <Loader2 className="w-3.5 h-3.5 animate-spin text-green-400" />}
                    </div>
                    <p className="text-[11px] text-[#9ca3af]">
                      Manually move this creator between Testing, Reserved, or Rejected tiers. Saved directly to SQLite.
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      {(['testing', 'reserved', 'rejected'] as const).map((t) => (
                        <button
                          key={t}
                          disabled={overriding || selected.allocation_tier === t}
                          onClick={() => handleOverride(t)}
                          className={`py-2 rounded-lg font-medium capitalize border transition ${
                            selected.allocation_tier === t
                              ? 'bg-green-500/15 border-green-500/40 text-green-400'
                              : 'bg-[#131720] border-[#232936] text-[#9ca3af] hover:text-white'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] text-xs tabular-nums flex items-center justify-between">
                    <span className="text-[#9ca3af]">Tranche 1 Allocation</span>
                    <span className="font-semibold text-green-400">{formatINR(selected.initial_allocation_inr)}</span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-sm text-[#9ca3af] text-center py-12">
              Select a creator row to inspect details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
