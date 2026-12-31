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
    if (level === 'low') return 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30';
    if (level === 'medium') return 'bg-amber-500/12 text-amber-300 border-amber-500/30';
    return 'bg-rose-500/12 text-rose-300 border-rose-500/30';
  };

  const tierBadge = (tier: string) => {
    if (tier === 'testing') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (tier === 'reserved') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-slate-700/40 text-slate-400 border-slate-600/40';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Creator Intelligence</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Inspect creator profiles, 12-post historical trends, ML prediction intervals, and override allocations interactively.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creator or category..."
              className="bg-slate-900/90 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <Filter className="w-4 h-4 text-slate-400 ml-1" />
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as any)}
            className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Tiers ({recommendations.length})</option>
            <option value="testing">Tranche 1 Testing</option>
            <option value="reserved">Tranche 2 Reserved</option>
            <option value="rejected">Not Recommended</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as any)}
            className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200"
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
        <div className="glass-card rounded-2xl p-4 border-emerald-500/30">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <GitCompare className="w-4 h-4" />
              <span>Side-by-Side Creator Comparison ({compared.length}/2 selected)</span>
            </div>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {compared.map((c) => (
              <div key={c.creator_id} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="md" />
                  <div>
                    <div className="font-semibold text-white">{c.display_name} <span className="text-slate-400 font-normal">({c.creator_id})</span></div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      ML: {formatCompact(c.pred_low)}–<span className="text-emerald-300 font-semibold">{formatCompact(c.pred_central)}</span>–{formatCompact(c.pred_high)} • Conf {Math.round(c.model_confidence * 100)}%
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
        {/* Table */}
        <div className="xl:col-span-8 glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
                  <th className="py-3.5 px-3 w-10">Cmp</th>
                  <th className="py-3.5 px-3">Creator</th>
                  <th className="py-3.5 px-3">Fit</th>
                  <th className="py-3.5 px-3">Hist. Avg</th>
                  <th className="py-3.5 px-3">ML Forecast</th>
                  <th className="py-3.5 px-3">Cost (Sim.)</th>
                  <th className="py-3.5 px-3">Risk</th>
                  <th className="py-3.5 px-4 text-right">Score / Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {filtered.map((r) => {
                  const isSel = selected?.creator_id === r.creator_id;
                  const isCmp = compareIds.includes(r.creator_id);
                  return (
                    <tr
                      key={r.creator_id}
                      onClick={() => setSelected(r)}
                      className={`cursor-pointer transition ${
                        isSel ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-3.5 px-3">
                        <button
                          onClick={(e) => toggleCompare(r.creator_id, e)}
                          title="Compare creator"
                          className={`w-5 h-5 rounded border flex items-center justify-center transition ${
                            isCmp
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'border-slate-600 text-transparent hover:border-emerald-400'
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
                            <div className="text-[11px] text-slate-400">
                              {r.creator_id} • {r.category} • {r.platform}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-slate-200 font-medium">{Math.round(r.audience_relevance * 100)}%</div>
                        <div className="text-[10px] text-slate-500">Brand {Math.round(r.brand_suitability * 100)}%</div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-slate-200">{formatCompact(r.avg_views)}</div>
                        <div className="text-[10px] text-slate-500">{r.avg_engagement_rate}% ER</div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="font-semibold text-emerald-300">
                          {formatCompact(r.pred_central)} views
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {formatCompact(r.pred_low)} – {formatCompact(r.pred_high)} (±{r.uncertainty_pct}%)
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-slate-200">{formatINR(r.simulated_cost_inr)}</div>
                        <ProvenanceBadge kind="simulated" text="SIM. FEE" />
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold capitalize ${riskBadge(r.risk_level)}`}>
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
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No creators match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Drawer */}
        <div className="xl:col-span-4 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CreatorAvatar name={selected.display_name} photoUrl={selected.photo_url} size="lg" ringClass="ring-emerald-400/40" />
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase mb-1 ${tierBadge(selected.allocation_tier)}`}>
                      {selected.allocation_tier}
                    </span>
                    <h2 className="font-display text-lg font-semibold text-white leading-tight">
                      {selected.display_name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {selected.handle_anon} • {selected.location_focus}
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-2xl font-display font-bold text-emerald-300">
                    {selected.decision_score}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">Score</div>
                </div>
              </div>

              {/* Historical 12-post Sparkline */}
              {posts.length > 0 && (
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.07]">
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="flex items-center gap-1 font-semibold text-slate-200">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                      Last 12 Posts (Actual Views)
                    </span>
                    <ProvenanceBadge kind="actual" text="SQLITE" />
                  </div>
                  <div className="h-20">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={posts}>
                        <Tooltip
                          formatter={(v: any) => `${Number(v).toLocaleString()} views`}
                          contentStyle={{ backgroundColor: '#070b12', borderColor: 'rgba(16,185,129,0.35)', borderRadius: '8px', fontSize: '11px' }}
                        />
                        <Area type="monotone" dataKey="views" stroke="#10b981" fill="#10b981" fillOpacity={0.2} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Prediction Interval Visual */}
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">ML View Interval</span>
                  <ProvenanceBadge kind="ml" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>Low: {formatCompact(selected.pred_low)}</span>
                  <span className="text-emerald-300 font-semibold">Central: {formatCompact(selected.pred_central)}</span>
                  <span>High: {formatCompact(selected.pred_high)}</span>
                </div>
                <div className="relative h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="absolute inset-y-0 left-[15%] right-[15%] bg-gradient-to-r from-emerald-500/60 via-amber-400 to-emerald-500/60 rounded-full" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Info className="w-4 h-4 text-emerald-400" />
                  <span>AI Decision Explanation</span>
                </div>
                <p className="text-slate-300 leading-relaxed">{selected.reasoning}</p>
              </div>

              {/* Interactive Manager Tier Override */}
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                  <span>Manager Tier Override</span>
                  {overriding && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />}
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {(['testing', 'reserved', 'rejected'] as const).map((t) => (
                    <button
                      key={t}
                      disabled={overriding || selected.allocation_tier === t}
                      onClick={() => handleOverride(t)}
                      className={`py-1.5 rounded-lg font-medium capitalize border transition ${
                        selected.allocation_tier === t
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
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
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-xs text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Passed Campaign Auditor statistical & brand suitability checks.</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-slate-400 text-center py-12">
              Select a creator row to inspect AI reasoning and risk flags.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
