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
  isAuthenticated: boolean;
  onRequireAuth: () => void;
}

export const CreatorIntelligenceSection: React.FC<CreatorIntelligenceSectionProps> = ({
  campaignId,
  recommendations,
  onUpdated,
  isAuthenticated,
  onRequireAuth,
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
  const [ytCostInput, setYtCostInput] = useState<Record<string, string>>({});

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
  const [manualSaving, setManualSaving] = useState(false);
  const [manualMsg, setManualMsg] = useState<string | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  // Price editing state in inspector controls
  const [priceInput, setPriceInput] = useState('');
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
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setYtImportingId(ch.channel_id);
    setYtError(null);
    setYtImportMsg(null);
    try {
      const rawCost = ytCostInput[ch.channel_id]?.trim();
      const quotedCost = rawCost ? Number(rawCost) : undefined;
      const res = await api.importYouTubeCreator({
        channel_id: ch.channel_id,
        category: 'Skincare & Beauty',
        location_focus: ch.country || 'Pan-India',
        quoted_cost_inr: quotedCost && !Number.isNaN(quotedCost) && quotedCost >= 0 ? quotedCost : undefined,
        campaign_id: campaignId,
      });
      setYtImportMsg(
        `Imported "${res.title}". Run AI Agents in the AI Agent Centre when ready to score.`
      );
      onUpdated();
    } catch (err: any) {
      const msg = err.message || 'Failed to import YouTube creator.';
      if (msg.toLowerCase().includes('sign-in') || msg.toLowerCase().includes('session')) {
        onRequireAuth();
      } else {
        setYtError(msg);
      }
    } finally {
      setYtImportingId(null);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setManualSaving(true);
    setManualError(null);
    setManualMsg(null);
    try {
      const res = await api.createManualCreator({
        display_name: manualName.trim(),
        handle: manualHandle.trim(),
        platform: 'Instagram',
        category: manualCategory.trim() || 'Skincare & Beauty',
        location_focus: manualLocation.trim() || 'Pan-India',
        followers: Math.max(0, Number(manualFollowers) || 0),
        avg_views: Math.max(0, Number(manualAvgViews) || 0),
        avg_engagement_rate: Math.max(0, Math.min(100, Number(manualEr) || 0)),
        quoted_cost_inr: manualCost.trim() ? Number(manualCost) : undefined,
      });
      setManualMsg(`Added ${manualName.trim()} (${res.creator_id}) — Entered manually.`);
      setManualName('');
      setManualHandle('');
      setManualFollowers('');
      setManualAvgViews('');
      setManualEr('');
      setManualCost('');
      onUpdated();
    } catch (err: any) {
      const msg = err.message || 'Failed to add Instagram creator.';
      if (msg.toLowerCase().includes('sign-in') || msg.toLowerCase().includes('session')) {
        onRequireAuth();
      } else {
        setManualError(msg);
      }
    } finally {
      setManualSaving(false);
    }
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setPriceSaving(true);
    setPriceMsg(null);
    try {
      const val = priceInput.trim() === '' ? null : Number(priceInput);
      await api.updateCreatorPrice(selected.creator_id, val);
      setPriceMsg(val && val > 0 ? `Updated price to ${formatINR(val)}.` : 'Marked price as Not available.');
      onUpdated();
    } catch (err: any) {
      const msg = err.message || 'Failed to update price.';
      if (msg.toLowerCase().includes('sign-in') || msg.toLowerCase().includes('session')) {
        onRequireAuth();
      } else {
        setPriceMsg(msg);
      }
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
    if (level === 'low') return 'bg-[#1E4D3B]/10 text-[#1E4D3B] border-[#1E4D3B]/30';
    if (level === 'medium') return 'bg-[#C98A2B]/15 text-[#73490B] border-[#C98A2B]/45';
    return 'bg-[#C45D3E]/12 text-[#8A3319] border-[#C45D3E]/40';
  };

  const tierBadge = (tier: string) => {
    if (tier === 'testing') return 'bg-[#1E4D3B]/12 text-[#163B2D] border-[#1E4D3B]/35';
    if (tier === 'reserved') return 'bg-[#1C2420]/8 text-[#1C2420] border-[#1C2420]/20';
    return 'bg-[#C45D3E]/12 text-[#8A3319] border-[#C45D3E]/40';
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
          <h1 className="font-display text-2xl font-semibold text-[#1C2420]">Creator Intelligence</h1>
          <p className="text-sm text-[#5C645E] mt-0.5">
            Compare ML forecasts, inspect historical performance, and adjust creator tiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#545C56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search creator..."
              className="input-dark rounded-xl pl-8 pr-3 py-1.5 text-xs placeholder-[#6b7280]"
            />
          </div>

          <Filter className="w-4 h-4 text-[#545C56] ml-1" />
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
            <Video className="w-3.5 h-3.5 text-[#1E4D3B]" />
            <span>{ytOpen ? 'Hide YouTube Search' : 'Find YouTube Creators'}</span>
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#1E4D3B]" />
            <span>{manualOpen ? 'Hide Manual Form' : 'Add Instagram Creator'}</span>
          </button>
        </div>
      </div>

      {/* Simpler Find YouTube Creators Panel (no API wording; password box only on import) */}
      {ytOpen && (
        <div className="surface-card rounded-2xl p-5 space-y-4 border-[#1E4D3B]/30">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
              <Video className="w-4 h-4 text-[#1E4D3B]" />
              <span>Find YouTube Creators</span>
            </div>
            <p className="text-xs text-[#5C645E] mt-0.5">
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
            <div className="p-3 rounded-xl bg-[#C45D3E]/12 border border-[#C45D3E]/45 text-xs text-[#8A3319]">
              {ytError}
            </div>
          )}

          {ytImportMsg && (
            <div className="p-3 rounded-xl bg-[#1E4D3B]/10 border border-[#1E4D3B]/35 text-xs text-[#163B2D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1E4D3B]" />
              <span>{ytImportMsg}</span>
            </div>
          )}

          {ytResults.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ytResults.map((ch) => (
                <div
                  key={ch.channel_id}
                  className="p-4 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {ch.thumbnail_url ? (
                        <img
                          src={youtubeThumbnailUrl(ch.thumbnail_url)}
                          alt={ch.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-[#DED8CC] shrink-0 bg-[#ECE7DD]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#ECE7DD] border border-[#DED8CC] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1C2420] truncate">{ch.title}</div>
                        <div className="text-[11px] text-[#5C645E] truncate">
                          {ch.handle || ch.channel_id} {ch.country ? `• ${ch.country}` : ''}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#545C56] text-[10px]">Subscribers</div>
                      <div className="text-[#1C2420] font-medium">
                        {ch.subscribers !== null ? formatCompact(ch.subscribers) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">Est. Avg Views</div>
                      <div className="text-[#1E4D3B] font-semibold">
                        {ch.estimated_avg_views !== null ? formatCompact(ch.estimated_avg_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">Est. Engagement</div>
                      <div className="text-[#1C2420] font-medium">
                        {ch.estimated_engagement_rate !== null ? `${ch.estimated_engagement_rate}%` : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">Total Channel Views</div>
                      <div className="text-[#1C2420]">
                        {ch.total_views !== null ? formatCompact(ch.total_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">CTR / Conversions</div>
                      <div className="text-[#5C645E]">Not available</div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">Price</div>
                      <div className="text-[#5C645E]">Not available</div>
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
                        <span>{isAuthenticated ? 'Import Creator' : 'Sign In to Import'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Manual Instagram Creator Form */}
      {manualOpen && (
        <form onSubmit={handleManualSubmit} className="surface-card rounded-2xl p-5 space-y-4 border-[#1E4D3B]/30">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
              <UserPlus className="w-4 h-4 text-[#1E4D3B]" />
              <span>Add Instagram Creator (Entered manually)</span>
            </div>
            <p className="text-xs text-[#5C645E] mt-0.5">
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
            <div className="p-3 rounded-xl bg-[#C45D3E]/12 border border-[#C45D3E]/45 text-xs text-[#8A3319]">
              {manualError}
            </div>
          )}
          {manualMsg && (
            <div className="p-3 rounded-xl bg-[#1E4D3B]/10 border border-[#1E4D3B]/35 text-xs text-[#163B2D]">
              {manualMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="submit"
              disabled={manualSaving}
              className="px-4 py-2 rounded-xl text-xs btn-primary whitespace-nowrap disabled:opacity-50"
            >
              {manualSaving ? 'Saving...' : isAuthenticated ? 'Save Instagram Creator' : 'Sign In & Save Creator'}
            </button>
          </div>
        </form>
      )}

      {/* Side-by-Side Comparison Strip */}
      {compared.length > 0 && (
        <div className="surface-card rounded-2xl p-4 border-[#1E4D3B]/35">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E4D3B]">
              <GitCompare className="w-4 h-4" />
              <span>Side-by-Side Comparison ({compared.length}/2 selected)</span>
            </div>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs text-[#5C645E] hover:text-[#1C2420] flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {compared.map((c) => {
              const ready = hasEnoughData(c);
              return (
                <div key={c.creator_id} className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="md" />
                    <div>
                      <div className="font-semibold text-[#1C2420]">
                        {c.display_name} <span className="text-[#545C56] font-normal">({c.creator_id})</span>
                      </div>
                      <div className="text-[11px] text-[#5C645E] mt-0.5">
                        {ready
                          ? `ML (Est., sample-trained): ${formatCompact(c.pred_low)}–${formatCompact(c.pred_central)}–${formatCompact(c.pred_high)} • Conf ${Math.round(c.model_confidence * 100)}%`
                          : 'ML Forecast: Not enough data'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-[#1C2420]">{ready ? `${c.decision_score}/100 (Est.)` : 'Not enough data'}</div>
                    <div className="text-[11px] text-[#73490B]">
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
          <h2 className="font-display text-lg font-semibold text-[#1C2420]">No creators added yet</h2>
          <p className="text-xs text-[#5C645E] max-w-md mx-auto leading-relaxed">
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
              <UserPlus className="w-4 h-4 text-[#1E4D3B]" />
              <span>Add Instagram Creator</span>
            </button>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Mobile Cards (360px) & Desktop Table */}
        <div className="xl:col-span-8 surface-card rounded-2xl overflow-hidden">
          <div className="sm:hidden divide-y divide-[#DED8CC]">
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
                    isSel ? 'bg-[#1E4D3B]/[0.08]' : 'hover:bg-[#ECE7DD]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreatorAvatar name={r.display_name} photoUrl={r.photo_url} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-[#1C2420] truncate">{r.display_name}</span>
                          {srcLabel && (
                            <span className="px-1.5 py-0.5 rounded bg-[#ECE7DD] border border-[#DED8CC] text-[9px] text-[#5C645E]">
                              {srcLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#5C645E] truncate">
                          {r.platform} • {ready ? `${Math.round(r.audience_relevance * 100)}% fit (Est.)` : 'Fit: Not enough data'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => toggleCompare(r.creator_id, e)}
                      title="Compare creator"
                      className={`px-2 py-1 rounded-lg border text-[10px] font-medium shrink-0 transition ${
                        isCmp
                          ? 'bg-[#1E4D3B] border-[#1E4D3B] text-white'
                          : 'border-[#CFC8BA] text-[#5C645E] hover:border-[#1E4D3B]'
                      }`}
                    >
                      {isCmp ? '✓ Cmp' : '+ Cmp'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#545C56] text-[10px]">Avg Views</div>
                      <div className="text-[#1C2420] font-medium">
                        {r.avg_views > 0 ? formatCompact(r.avg_views) : 'Not available'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">ML Est. (Sample)</div>
                      <div className={ready ? 'text-[#1E4D3B] font-semibold' : 'text-[#5C645E]'}>
                        {ready ? `${formatCompact(r.pred_central)} (Est.)` : 'Not enough data'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#545C56] text-[10px]">Price</div>
                      <div className="text-[#1C2420] font-medium">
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
                    <span className="text-xs font-semibold text-[#1C2420] tabular-nums">
                      {ready ? `${r.decision_score}/100 (Est.)` : 'Not enough data'}
                    </span>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-10 text-center text-xs text-[#5C645E]">
                No creators match the selected filters.
              </div>
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DED8CC] text-[10px] uppercase tracking-wider text-[#5C645E] bg-[#F6F3EC]">
                  <th className="py-3.5 px-3 w-10">Cmp</th>
                  <th className="py-3.5 px-3">Creator</th>
                  <th className="py-3.5 px-3">Avg Views</th>
                  <th className="py-3.5 px-3">ML Forecast (Est.)</th>
                  <th className="py-3.5 px-3">Price</th>
                  <th className="py-3.5 px-3">Risk</th>
                  <th className="py-3.5 px-4 text-right">Score / Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DED8CC] text-xs">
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
                        isSel ? 'bg-[#1E4D3B]/[0.08]' : 'hover:bg-[#ECE7DD]'
                      }`}
                    >
                      <td className="py-3.5 px-3">
                        <button
                          onClick={(e) => toggleCompare(r.creator_id, e)}
                          title="Compare creator"
                          className={`w-5 h-5 rounded border flex items-center justify-center transition ${
                            isCmp
                              ? 'bg-[#1E4D3B] border-[#1E4D3B] text-white'
                              : 'border-[#CFC8BA] text-transparent hover:border-[#1E4D3B]'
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
                              <span className="font-semibold text-[#1C2420]">{r.display_name}</span>
                              {srcLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-[#ECE7DD] border border-[#DED8CC] text-[9px] text-[#5C645E]">
                                  {srcLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#5C645E]">
                              {r.platform} • {ready ? `${Math.round(r.audience_relevance * 100)}% fit (Est.)` : 'Fit: Not enough data'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="text-[#1C2420]">{r.avg_views > 0 ? formatCompact(r.avg_views) : 'Not available'}</div>
                        <div className="text-[10px] text-[#545C56]">
                          {r.avg_engagement_rate > 0 ? `${r.avg_engagement_rate}% ER` : 'ER: Not available'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        {ready ? (
                          <>
                            <div className="font-semibold text-[#1E4D3B]">
                              {formatCompact(r.pred_central)} views (Est.)
                            </div>
                            <div className="text-[10px] text-[#5C645E]">
                              {formatCompact(r.pred_low)} – {formatCompact(r.pred_high)} • Sample-trained ML
                            </div>
                          </>
                        ) : (
                          <span className="text-[#5C645E]">Not enough data</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums">
                        {r.simulated_cost_inr > 0 ? (
                          <div className="text-[#1C2420]">{formatINR(r.simulated_cost_inr)}</div>
                        ) : (
                          <span className="text-[#5C645E]">Not available</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-medium capitalize ${riskBadge(r.risk_level)}`}>
                          {r.risk_level}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <div className="font-semibold text-[#1C2420]">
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
                    <td colSpan={7} className="py-10 text-center text-[#5C645E]">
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
                    <h2 className="font-display text-base font-semibold text-[#1C2420] leading-tight">
                      {selected.display_name}
                    </h2>
                    <p className="text-xs text-[#5C645E]">
                      {selected.category} • {selected.location_focus}
                    </p>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-xl font-display font-bold text-[#1E4D3B]">
                    {hasEnoughData(selected) ? selected.decision_score : 'N/A'}
                  </div>
                  <div className="text-[10px] text-[#545C56] uppercase">
                    {hasEnoughData(selected) ? 'Score (Est.)' : 'Not enough data'}
                  </div>
                </div>
              </div>

              {/* Inspector Tabs */}
              <div className="grid grid-cols-3 gap-1 bg-[#F6F3EC] border border-[#DED8CC] rounded-xl p-1 text-[11px]">
                {(['summary', 'history', 'controls'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setInspectorTab(tab)}
                    className={`py-1.5 rounded-lg font-medium capitalize transition ${
                      inspectorTab === tab
                        ? 'bg-[#1E4D3B]/12 text-[#1E4D3B]'
                        : 'text-[#5C645E] hover:text-[#1C2420]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {inspectorTab === 'summary' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1C2420]">ML View Interval (Est.)</span>
                      <ProvenanceBadge kind="ml" text="Sample-trained ML" />
                    </div>
                    {hasEnoughData(selected) ? (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-[#5C645E] tabular-nums">
                          <span>Low: {formatCompact(selected.pred_low)}</span>
                          <span className="text-[#1E4D3B] font-semibold">Central: {formatCompact(selected.pred_central)}</span>
                          <span>High: {formatCompact(selected.pred_high)}</span>
                        </div>
                        <div className="relative h-2 rounded-full bg-[#DED8CC] overflow-hidden">
                          <div className="absolute inset-y-0 left-[15%] right-[15%] bg-[#1E4D3B]/75 rounded-full" />
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-[#5C645E]">Not enough data — run AI Agents after adding views/followers.</div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#1C2420]">
                      <Info className="w-4 h-4 text-[#1E4D3B]" />
                      <span>AI Decision Explanation</span>
                    </div>
                    <p className="text-[#5C645E] leading-relaxed">{selected.reasoning}</p>
                    {selected.trade_off && (
                      <div className="pt-2 mt-2 border-t border-[#DED8CC] text-[11px]">
                        <span className="font-semibold text-[#1C2420]">Trade-off: </span>
                        <span className="text-[#5C645E]">{selected.trade_off}</span>
                      </div>
                    )}
                  </div>

                  {selected.risk_flags.length > 0 ? (
                    <div className="p-3.5 rounded-xl bg-[#C98A2B]/15 border border-[#C98A2B]/45 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#73490B]">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Auditor Risk Flags</span>
                      </div>
                      <ul className="list-disc list-inside text-xs text-[#6E450B]/90 space-y-1">
                        {selected.risk_flags.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#1E4D3B]/10 border border-[#1E4D3B]/30 flex items-center gap-2 text-xs text-[#1E4D3B]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Passed Campaign Auditor checks.</span>
                    </div>
                  )}
                </div>
              )}

              {inspectorTab === 'history' && (
                <div className="space-y-3">
                  {posts.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
                      <div className="flex items-center justify-between text-[11px] mb-2">
                        <span className="flex items-center gap-1 font-semibold text-[#1C2420]">
                          <TrendingUp className="w-3.5 h-3.5 text-[#1E4D3B]" />
                          Last 12 Posts (Actual Views)
                        </span>
                        <ProvenanceBadge kind="actual" text="SQLite" />
                      </div>
                      <div className="h-28">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={posts}>
                            <Tooltip
                              formatter={(v: any) => `${Number(v).toLocaleString()} views`}
                              contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#DED8CC', color: '#1C2420', borderRadius: '8px', fontSize: '11px' }}
                            />
                            <Area type="monotone" dataKey="views" stroke="#22c55e" fill="#1E4D3B" fillOpacity={0.18} strokeWidth={2} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
                      <div className="text-[#5C645E]">Model Confidence</div>
                      <div className="text-base font-semibold text-[#1C2420] mt-0.5">
                        {Math.round(selected.model_confidence * 100)}%
                      </div>
                      <div className="text-[10px] text-[#545C56]">±{selected.uncertainty_pct}% spread</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
                      <div className="text-[#5C645E]">Trend Relevance</div>
                      <div className="text-base font-semibold text-[#1C2420] mt-0.5">
                        {Math.round(selected.trend_relevance * 100)}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
                      <div className="text-[#5C645E]">Hist. Reliability</div>
                      <div className="text-base font-semibold text-[#1E4D3B] mt-0.5">
                        {Math.round(selected.historical_reliability * 100)}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
                      <div className="text-[#5C645E]">Brand Suitability</div>
                      <div className="text-base font-semibold text-[#1C2420] mt-0.5">
                        {Math.round(selected.brand_suitability * 100)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {inspectorTab === 'controls' && (
                <div className="space-y-3">
                  <form onSubmit={handleSavePrice} className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] space-y-2.5">
                    <div className="text-xs font-semibold text-[#1C2420]">Creator Price (INR)</div>
                    <p className="text-[11px] text-[#5C645E]">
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
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="submit"
                        disabled={priceSaving}
                        className="px-3 py-1.5 rounded-lg text-xs btn-primary whitespace-nowrap disabled:opacity-50"
                      >
                        {priceSaving ? 'Saving...' : isAuthenticated ? 'Save Price' : 'Sign In & Save Price'}
                      </button>
                    </div>
                    {priceMsg && <div className="text-[11px] text-[#1E4D3B]">{priceMsg}</div>}
                  </form>

                  <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#1C2420]">
                      <span>Manager Tier Override</span>
                      {overriding && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E4D3B]" />}
                    </div>
                    <p className="text-[11px] text-[#5C645E]">
                      Manually move this creator between Testing, Reserved, or Rejected tiers.
                    </p>
                    {overrideError && <p className="text-[11px] text-[#8A3319]">{overrideError}</p>}
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      {(['testing', 'reserved', 'rejected'] as const).map((t) => (
                        <button
                          key={t}
                          disabled={overriding || selected.allocation_tier === t}
                          onClick={() => handleOverride(t)}
                          className={`py-2 rounded-lg font-medium capitalize border transition ${
                            selected.allocation_tier === t
                              ? 'bg-[#1E4D3B]/12 border-[#1E4D3B]/40 text-[#1E4D3B]'
                              : 'bg-white border-[#DED8CC] text-[#5C645E] hover:text-[#1C2420]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] text-xs tabular-nums flex items-center justify-between">
                    <span className="text-[#5C645E]">Tranche 1 Allocation</span>
                    <span className="font-semibold text-[#1E4D3B]">
                      {selected.initial_allocation_inr > 0 ? formatINR(selected.initial_allocation_inr) : 'Not allocated'}
                    </span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-sm text-[#5C645E] text-center py-12">
              Select a creator row to inspect details.
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
