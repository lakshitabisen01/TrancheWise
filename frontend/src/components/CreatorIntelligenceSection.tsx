import React, { useState, useEffect } from 'react';
import { Info, Filter, AlertTriangle, Search, GitCompare, CheckCircle2, X, TrendingUp, Loader2, Video, UserPlus } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip } from 'recharts';
import type { CreatorRecommendation, YouTubeChannelResult } from '../types';
import { api, formatCompact, formatINR, youtubeThumbnailUrl } from '../api';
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

  // YouTube search & import state (password box shown only when importing)
  const [ytOpen, setYtOpen] = useState(false);
  const [ytQuery, setYtQuery] = useState('');
  const [ytSearching, setYtSearching] = useState(false);
  const [ytResults, setYtResults] = useState<YouTubeChannelResult[]>([]);
  const [ytError, setYtError] = useState<string | null>(null);
  const [ytImportMsg, setYtImportMsg] = useState<string | null>(null);
  const [ytImportingId, setYtImportingId] = useState<string | null>(null);
  const [ytPromptChannelId, setYtPromptChannelId] = useState<string | null>(null);
  const [ytCostInput, setYtCostInput] = useState<Record<string, string>>({});
  const [ytAdminToken, setYtAdminToken] = useState('');

  // Manual Instagram creator state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualHandle, setManualHandle] = useState('');
  const [manualFollowers, setManualFollowers] = useState('');
  const [manualAvgViews, setManualAvgViews] = useState('');
  const [manualEr, setManualEr] = useState('');
  const [manualCost, setManualCost] = useState('');
  const [manualCategory, setManualCategory] = useState('Skincare & Beauty');
  const [manualLocation, setManualLocation] = useState('Pan-India');
  const [manualToken, setManualToken] = useState('');
  const [manualSaving, setManualSaving] = useState(false);
  const [manualMsg, setManualMsg] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  // Price editing state in inspector controls
  const [priceInput, setPriceInput] = useState('');
  const [priceToken, setPriceToken] = useState('');
  const [priceSaving, setPriceSaving] = useState(false);
  const [priceMsg, setPriceMsg] = useState<string | null>(null);
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = ytQuery.trim();
    if (q.length < 2) {
      setYtError('Enter at least 2 characters to search YouTube channels.');
      return;
    }
    setYtSearching(true);
    setYtError(null);
    setYtImportMsg(null);
    try {
      const res = await api.searchYouTube(q, 5);
      setYtResults(res.results);
      if (res.results.length === 0) {
        setYtError('No matching YouTube channels found.');
      }
    } catch (err: any) {
      setYtError(err.message || 'YouTube search failed.');
    } finally {
      setYtSearching(false);
    }
  };

  const handleYouTubeImport = async (ch: YouTubeChannelResult) => {
    if (!ytAdminToken.trim()) {
      setYtPromptChannelId(ch.channel_id);
      return;
    }
    setYtImportingId(ch.channel_id);
    setYtError(null);
    setYtImportMsg(null);
    try {
      const rawCost = ytCostInput[ch.channel_id]?.trim();
      const quotedCost = rawCost ? Number(rawCost) : undefined;
      const res = await api.importYouTubeCreator(
        {
          channel_id: ch.channel_id,
          category: 'Skincare & Beauty',
          location_focus: ch.country || 'Pan-India',
          quoted_cost_inr: quotedCost && !Number.isNaN(quotedCost) && quotedCost >= 0 ? quotedCost : undefined,
          campaign_id: campaignId,
        },
        ytAdminToken.trim()
      );
      setYtImportMsg(
        `Imported "${res.title}". Run AI Agents in the AI Agent Centre when ready to score.`
      );
      setYtPromptChannelId(null);
      onUpdated();
    } catch (err: any) {
      setYtError(err.message || 'Failed to import YouTube creator.');
    } finally {
      setYtImportingId(null);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) {
      setManualError('Enter the Admin Token to save a manual creator.');
      return;
    }
    setManualSaving(true);
    setManualError(null);
    setManualMsg(null);
    try {
      const res = await api.createManualCreator(
        {
          display_name: manualName.trim(),
          handle: manualHandle.trim(),
          platform: 'Instagram',
          category: manualCategory.trim() || 'Skincare & Beauty',
          location_focus: manualLocation.trim() || 'Pan-India',
          followers: Math.max(0, Number(manualFollowers) || 0),
          avg_views: Math.max(0, Number(manualAvgViews) || 0),
          avg_engagement_rate: Math.max(0, Math.min(100, Number(manualEr) || 0)),
          quoted_cost_inr: manualCost.trim() ? Number(manualCost) : undefined,
        },
        manualToken.trim()
      );
      setManualMsg(`Added ${manualName.trim()} (${res.creator_id}) — Entered manually.`);
      setManualName('');
      setManualHandle('');
      setManualFollowers('');
      setManualAvgViews('');
      setManualEr('');
      setManualCost('');
      onUpdated();
    } catch (err: any) {
      setManualError(err.message || 'Failed to add Instagram creator.');
    } finally {
      setManualSaving(false);
    }
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!priceToken.trim()) {
      setPriceMsg('Enter Admin Token to update price.');
      return;
    }
    setPriceSaving(true);
    setPriceMsg(null);
    try {
      const val = priceInput.trim() === '' ? null : Number(priceInput);
      await api.updateCreatorPrice(selected.creator_id, val, priceToken.trim());
      setPriceMsg(val && val > 0 ? `Updated price to ${formatINR(val)}.` : 'Marked price as Not available.');
      onUpdated();
    } catch (err: any) {
      setPriceMsg(err.message || 'Failed to update price.');
    } finally {
      setPriceSaving(false);
    }
  };

  useEffect(() => {
    if (selected) {
      const updated = recommendations.find((r) => r.creator_id === selected.creator_id);
      if (updated) {
        setSelected(updated);
        setPriceInput(updated.simulated_cost_inr > 0 ? String(updated.simulated_cost_inr) : '');
      }
      api.getCreatorPosts(selected.creator_id).then(setPosts).catch(() => setPosts([]));
    } else if (recommendations.length > 0) {
      setSelected(recommendations[0]);
      setPriceInput(recommendations[0].simulated_cost_inr > 0 ? String(recommendations[0].simulated_cost_inr) : '');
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
    setOverrideError(null);
    try {
      await api.overrideCreatorTier(campaignId, selected.creator_id, tier);
      onUpdated();
    } catch (err: any) {
      setOverrideError(err.message || 'Could not update creator tier.');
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

  const hasEnoughData = (r: CreatorRecommendation) =>
    r.has_enough_data !== undefined ? r.has_enough_data : r.pred_central > 0 && r.decision_score > 0;

  const sourceBadge = (r: CreatorRecommendation) => {
    if (r.source === 'manual') return 'Entered manually';
    if (r.source === 'youtube_api') return 'YouTube';
    if (r.source === 'sample') return 'Sample data';
    return null;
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

          <button
            type="button"
            onClick={() => setYtOpen((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Video className="w-3.5 h-3.5 text-green-400" />
            <span>{ytOpen ? 'Hide YouTube Search' : 'Find YouTube Creators'}</span>
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 text-green-400" />
            <span>{manualOpen ? 'Hide Manual Form' : 'Add Instagram Creator'}</span>
          </button>
        </div>
      </div>

      {/* Simpler Find YouTube Creators Panel (no API wording; password box only on import) */}
      {ytOpen && (
        <div className="surface-card rounded-2xl p-5 space-y-4 border-green-500/25">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Video className="w-4 h-4 text-green-400" />
              <span>Find YouTube Creators</span>
            </div>
            <p className="text-xs text-[#9ca3af] mt-0.5">
              Search live YouTube channels and review real subscriber counts and recent video view estimates.
            </p>
          </div>

          <form onSubmit={handleYouTubeSearch} className="flex flex-col sm:flex-row gap-2">
            <input
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              maxLength={80}
              placeholder="Search YouTube channel (e.g. skincare india, tech reviewer)..."
              className="flex-1 input-dark rounded-xl px-3.5 py-2 text-xs placeholder-[#6b7280]"
            />
            <button
              type="submit"
              disabled={ytSearching}
              className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              {ytSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{ytSearching ? 'Searching...' : 'Search'}</span>
            </button>
          </form>

          {ytError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {ytError}
            </div>
          )}

          {ytImportMsg && (
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-xs text-green-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-green-400" />
              <span>{ytImportMsg}</span>
            </div>
          )}

          {ytResults.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ytResults.map((ch) => (
                <div
                  key={ch.channel_id}
                  className="p-4 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {ch.thumbnail_url ? (
                        <img
                          src={youtubeThumbnailUrl(ch.thumbnail_url)}
                          alt={ch.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-[#232936] shrink-0 bg-[#181d28]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#181d28] border border-[#232936] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{ch.title}</div>
                        <div className="text-[11px] text-[#9ca3af] truncate">
                          {ch.handle || ch.channel_id} {ch.country ? `• ${ch.country}` : ''}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Subscribers</div>
                      <div className="text-white font-medium">
                        {ch.subscribers !== null ? formatCompact(ch.subscribers) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Est. Avg Views</div>
                      <div className="text-green-400 font-semibold">
                        {ch.estimated_avg_views !== null ? formatCompact(ch.estimated_avg_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Est. Engagement</div>
                      <div className="text-white font-medium">
                        {ch.estimated_engagement_rate !== null ? `${ch.estimated_engagement_rate}%` : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Total Channel Views</div>
                      <div className="text-[#d1d5db]">
                        {ch.total_views !== null ? formatCompact(ch.total_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">CTR / Conversions</div>
                      <div className="text-[#9ca3af]">Not available</div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Price</div>
                      <div className="text-[#9ca3af]">Not available</div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Optional quote (INR)"
                        value={ytCostInput[ch.channel_id] || ''}
                        onChange={(e) =>
                          setYtCostInput((prev) => ({ ...prev, [ch.channel_id]: e.target.value }))
                        }
                        className="flex-1 input-dark rounded-lg px-2.5 py-1.5 text-[11px] placeholder-[#6b7280]"
                      />
                      <button
                        type="button"
                        onClick={() => handleYouTubeImport(ch)}
                        disabled={ytImportingId === ch.channel_id}
                        className="px-3 py-1.5 rounded-lg text-xs btn-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                      >
                        {ytImportingId === ch.channel_id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        <span>Import Creator</span>
                      </button>
                    </div>

                    {ytPromptChannelId === ch.channel_id && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-[#131720] border border-[#232936]">
                        <input
                          type="password"
                          value={ytAdminToken}
                          onChange={(e) => setYtAdminToken(e.target.value)}
                          placeholder="Enter admin token to import"
                          autoComplete="off"
                          className="flex-1 input-dark rounded-lg px-2.5 py-1.5 text-[11px] placeholder-[#6b7280]"
                        />
                        <button
                          type="button"
                          onClick={() => handleYouTubeImport(ch)}
                          disabled={!ytAdminToken.trim() || ytImportingId === ch.channel_id}
                          className="px-3 py-1.5 rounded-lg text-xs btn-primary whitespace-nowrap disabled:opacity-50"
                        >
                          Confirm Import
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Manual Instagram Creator Form */}
      {manualOpen && (
        <form onSubmit={handleManualSubmit} className="surface-card rounded-2xl p-5 space-y-4 border-green-500/25">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <UserPlus className="w-4 h-4 text-green-400" />
              <span>Add Instagram Creator (Entered manually)</span>
            </div>
            <p className="text-xs text-[#9ca3af] mt-0.5">
              Enter only verified numbers you have for this Instagram creator. Missing price will show as &quot;Not available&quot;.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input
              required
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Creator Name *"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              required
              value={manualHandle}
              onChange={(e) => setManualHandle(e.target.value)}
              placeholder="@handle *"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              required
              type="number"
              min={0}
              value={manualFollowers}
              onChange={(e) => setManualFollowers(e.target.value)}
              placeholder="Followers *"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              required
              type="number"
              min={0}
              value={manualAvgViews}
              onChange={(e) => setManualAvgViews(e.target.value)}
              placeholder="Avg Views *"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              required
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={manualEr}
              onChange={(e) => setManualEr(e.target.value)}
              placeholder="Engagement Rate % *"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              type="number"
              min={0}
              value={manualCost}
              onChange={(e) => setManualCost(e.target.value)}
              placeholder="Quoted Price INR (optional)"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              value={manualCategory}
              onChange={(e) => setManualCategory(e.target.value)}
              placeholder="Category"
              className="input-dark rounded-xl px-3 py-2"
            />
            <input
              value={manualLocation}
              onChange={(e) => setManualLocation(e.target.value)}
              placeholder="Location focus"
              className="input-dark rounded-xl px-3 py-2"
            />
          </div>

          {manualError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {manualError}
            </div>
          )}
          {manualMsg && (
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-xs text-green-300">
              {manualMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="password"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Admin token *"
              autoComplete="off"
              className="sm:w-64 input-dark rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={manualSaving}
              className="px-4 py-2 rounded-xl text-xs btn-primary whitespace-nowrap disabled:opacity-50"
            >
              {manualSaving ? 'Saving...' : 'Save Instagram Creator'}
            </button>
          </div>
        </form>
      )}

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
            {compared.map((c) => {
              const ready = hasEnoughData(c);
              return (
                <div key={c.creator_id} className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="md" />
                    <div>
                      <div className="font-semibold text-white">
                        {c.display_name} <span className="text-[#6b7280] font-normal">({c.creator_id})</span>
                      </div>
                      <div className="text-[11px] text-[#9ca3af] mt-0.5">
                        {ready
                          ? `ML (Est., sample-trained): ${formatCompact(c.pred_low)}–${formatCompact(c.pred_central)}–${formatCompact(c.pred_high)} • Conf ${Math.round(c.model_confidence * 100)}%`
                          : 'ML Forecast: Not enough data'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-white">{ready ? `${c.decision_score}/100 (Est.)` : 'Not enough data'}</div>
                    <div className="text-[11px] text-amber-300">
                      {c.simulated_cost_inr > 0 ? formatINR(c.simulated_cost_inr) : 'Price: Not available'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {recommendations.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">No creators added yet</h2>
          <p className="text-xs text-[#9ca3af] max-w-md mx-auto leading-relaxed">
            Search live YouTube channels to import real creator stats, or add an Instagram creator manually.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setYtOpen(true)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2"
            >
              <Video className="w-4 h-4" />
              <span>Find YouTube Creators</span>
            </button>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs btn-secondary inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-green-400" />
              <span>Add Instagram Creator</span>
            </button>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Mobile Cards (360px) & Desktop Table */}
        <div className="xl:col-span-8 surface-card rounded-2xl overflow-hidden">
          <div className="sm:hidden divide-y divide-[#232936]">
            {filtered.map((r) => {
              const isSel = selected?.creator_id === r.creator_id;
              const isCmp = compareIds.includes(r.creator_id);
              const ready = hasEnoughData(r);
              const srcLabel = sourceBadge(r);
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-white truncate">{r.display_name}</span>
                          {srcLabel && (
                            <span className="px-1.5 py-0.5 rounded bg-[#181d28] border border-[#232936] text-[9px] text-[#9ca3af]">
                              {srcLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#9ca3af] truncate">
                          {r.platform} • {ready ? `${Math.round(r.audience_relevance * 100)}% fit (Est.)` : 'Fit: Not enough data'}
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
                      <div className="text-[#6b7280] text-[10px]">Avg Views</div>
                      <div className="text-[#f3f4f6] font-medium">
                        {r.avg_views > 0 ? formatCompact(r.avg_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">ML Est. (Sample)</div>
                      <div className={ready ? 'text-green-400 font-semibold' : 'text-[#9ca3af]'}>
                        {ready ? `${formatCompact(r.pred_central)} (Est.)` : 'Not enough data'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#6b7280] text-[10px]">Price</div>
                      <div className="text-[#f3f4f6] font-medium">
                        {r.simulated_cost_inr > 0 ? formatINR(r.simulated_cost_inr) : 'Not available'}
                      </div>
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
                    <span className="text-xs font-semibold text-white tabular-nums">
                      {ready ? `${r.decision_score}/100 (Est.)` : 'Not enough data'}
                    </span>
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
                  <th className="py-3.5 px-3">Avg Views</th>
                  <th className="py-3.5 px-3">ML Forecast (Est.)</th>
                  <th className="py-3.5 px-3">Price</th>
                  <th className="py-3.5 px-3">Risk</th>
                  <th className="py-3.5 px-4 text-right">Score / Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232936] text-xs">
                {filtered.map((r) => {
                  const isSel = selected?.creator_id === r.creator_id;
                  const isCmp = compareIds.includes(r.creator_id);
                  const ready = hasEnoughData(r);
                  const srcLabel = sourceBadge(r);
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
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-white">{r.display_name}</span>
                              {srcLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-[#181d28] border border-[#232936] text-[9px] text-[#9ca3af]">
                                  {srcLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9ca3af]">
                              {r.platform} • {ready ? `${Math.round(r.audience_relevance * 100)}% fit (Est.)` : 'Fit: Not enough data'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-[#f3f4f6]">{r.avg_views > 0 ? formatCompact(r.avg_views) : 'Not available'}</div>
                        <div className="text-[10px] text-[#6b7280]">
                          {r.avg_engagement_rate > 0 ? `${r.avg_engagement_rate}% ER` : 'ER: Not available'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        {ready ? (
                          <>
                            <div className="font-semibold text-green-400">
                              {formatCompact(r.pred_central)} views (Est.)
                            </div>
                            <div className="text-[10px] text-[#9ca3af]">
                              {formatCompact(r.pred_low)} – {formatCompact(r.pred_high)} • Sample-trained ML
                            </div>
                          </>
                        ) : (
                          <span className="text-[#9ca3af]">Not enough data</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        {r.simulated_cost_inr > 0 ? (
                          <div className="text-[#f3f4f6]">{formatINR(r.simulated_cost_inr)}</div>
                        ) : (
                          <span className="text-[#9ca3af]">Not available</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${riskBadge(r.risk_level)}`}>
                          {r.risk_level}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <div className="font-semibold text-white">
                          {ready ? `${r.decision_score}/100 (Est.)` : 'Not enough data'}
                        </div>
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
                    {hasEnoughData(selected) ? selected.decision_score : 'N/A'}
                  </div>
                  <div className="text-[10px] text-[#6b7280] uppercase">
                    {hasEnoughData(selected) ? 'Score (Est.)' : 'Not enough data'}
                  </div>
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
                      <span className="font-semibold text-white">ML View Interval (Est.)</span>
                      <ProvenanceBadge kind="ml" text="Sample-trained ML" />
                    </div>
                    {hasEnoughData(selected) ? (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-[#9ca3af] tabular-nums">
                          <span>Low: {formatCompact(selected.pred_low)}</span>
                          <span className="text-green-400 font-semibold">Central: {formatCompact(selected.pred_central)}</span>
                          <span>High: {formatCompact(selected.pred_high)}</span>
                        </div>
                        <div className="relative h-2 rounded-full bg-[#1e2432] overflow-hidden">
                          <div className="absolute inset-y-0 left-[15%] right-[15%] bg-green-500/75 rounded-full" />
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-[#9ca3af]">Not enough data — run AI Agents after adding views/followers.</div>
                    )}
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
                  <form onSubmit={handleSavePrice} className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-2.5">
                    <div className="text-xs font-semibold text-white">Creator Price (INR)</div>
                    <p className="text-[11px] text-[#9ca3af]">
                      Current: {selected.simulated_cost_inr > 0 ? formatINR(selected.simulated_cost_inr) : 'Not available'}. Creators without a price cannot be funded.
                    </p>
                    <input
                      type="number"
                      min={0}
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      placeholder="Enter quoted price (INR)"
                      className="w-full input-dark rounded-lg px-3 py-1.5 text-xs"
                    />
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="password"
                        value={priceToken}
                        onChange={(e) => setPriceToken(e.target.value)}
                        placeholder="Admin token"
                        autoComplete="off"
                        className="flex-1 input-dark rounded-lg px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={priceSaving}
                        className="px-3 py-1.5 rounded-lg text-xs btn-primary whitespace-nowrap disabled:opacity-50"
                      >
                        {priceSaving ? 'Saving...' : 'Save Price'}
                      </button>
                    </div>
                    {priceMsg && <div className="text-[11px] text-green-400">{priceMsg}</div>}
                  </form>

                  <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>Manager Tier Override</span>
                      {overriding && <Loader2 className="w-3.5 h-3.5 animate-spin text-green-400" />}
                    </div>
                    <p className="text-[11px] text-[#9ca3af]">
                      Manually move this creator between Testing, Reserved, or Rejected tiers.
                    </p>
                    {overrideError && <p className="text-[11px] text-rose-300">{overrideError}</p>}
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
                    <span className="font-semibold text-green-400">
                      {selected.initial_allocation_inr > 0 ? formatINR(selected.initial_allocation_inr) : 'Not allocated'}
                    </span>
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
      )}
    </div>
  );
};
