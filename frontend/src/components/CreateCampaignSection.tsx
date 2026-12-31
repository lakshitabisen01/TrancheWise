import React, { useState } from 'react';
import { Sparkles, Rocket, Loader2, CheckCircle2, Layers } from 'lucide-react';
import { api, formatINR } from '../api';

interface CreateCampaignSectionProps {
  onCampaignCreated: (campaignId: number) => void;
}

const SAMPLE_BRIEFS = [
  'We are launching a sunscreen product for college students with a budget of ₹10 lakh.',
  'Launching an AI productivity app for young professionals in Bengaluru with a budget of ₹15 lakh over 45 days on YouTube.',
  'Launching a hydration & fitness drink for college athletes in Mumbai with ₹6 lakh budget.',
];

export const CreateCampaignSection: React.FC<CreateCampaignSectionProps> = ({
  onCampaignCreated,
}) => {
  const [nlPrompt, setNlPrompt] = useState(SAMPLE_BRIEFS[0]);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parsedBadge, setParsedBadge] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: 'Sunscreen Campus Launch',
    brand: 'SunShield Labs',
    objective: 'Product Launch Awareness & Trial',
    target_audience: 'College Students (18–24)',
    category: 'Skincare & Beauty',
    target_location: 'Pan-India Metro & Tier-1 Campuses',
    total_budget: 1000000,
    duration_days: 30,
    platforms: ['Instagram', 'YouTube'],
    initial_tranche_pct: 30,
  });

  const handleParse = async (promptText?: string) => {
    const text = (promptText ?? nlPrompt).trim();
    if (!text) return;
    setParsing(true);
    setError(null);
    try {
      const res = await api.parsePrompt(text);
      setForm((prev) => ({
        ...prev,
        name: res.name,
        brand: res.brand,
        objective: res.objective,
        target_audience: res.target_audience,
        category: res.category,
        target_location: res.target_location,
        total_budget: res.total_budget,
        duration_days: res.duration_days,
        platforms: res.platforms,
      }));
      setParsedBadge(true);
    } catch (err: any) {
      setError(err.message || 'Failed to parse natural language brief');
    } finally {
      setParsing(false);
    }
  };

  const togglePlatform = (p: string) => {
    setForm((prev) => {
      const exists = prev.platforms.includes(p);
      const next = exists ? prev.platforms.filter((x) => x !== p) : [...prev.platforms, p];
      return { ...prev, platforms: next.length ? next : [p] };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.createCampaign({
        ...form,
        raw_prompt: nlPrompt,
      });
      onCampaignCreated(res.campaign_id);
    } catch (err: any) {
      setError(err.message || 'Failed to create campaign');
    } finally {
      setSubmitting(false);
    }
  };

  const initAmt = form.total_budget * (form.initial_tranche_pct / 100);
  const resAmt = form.total_budget - initAmt;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Create Investment Campaign</h1>
        <p className="text-sm text-slate-400 mt-1">
          Start with a plain-English brief or configure structured parameters. Launching runs Trend Scout, Influencer Intel (ML), and Campaign Auditor automatically.
        </p>
      </div>

      {/* Natural Language Extractor */}
      <div className="glass-card rounded-2xl p-5 border-purple-500/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>Natural-Language Campaign Parser</span>
          </div>
          {parsedBadge && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-300 bg-emerald-500/12 px-2.5 py-0.5 rounded-full border border-emerald-500/25">
              <CheckCircle2 className="w-3.5 h-3.5" /> Extracted into review form
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_BRIEFS.map((b, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setNlPrompt(b);
                handleParse(b);
              }}
              className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-purple-600/25 border border-white/10 text-slate-300 transition text-left"
            >
              Preset {i + 1}: {b.slice(0, 48)}...
            </button>
          ))}
        </div>

        <textarea
          rows={2}
          value={nlPrompt}
          onChange={(e) => {
            setNlPrompt(e.target.value);
            setParsedBadge(false);
          }}
          placeholder="e.g., We are launching a sunscreen product for college students with a budget of ₹10 lakh."
          className="w-full rounded-xl bg-slate-950/80 border border-white/10 p-3.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Extracts budget (lakhs/crores), audience, category, location, duration & platforms.
          </span>
          <button
            type="button"
            onClick={() => handleParse()}
            disabled={parsing}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600/30 hover:bg-purple-600/45 border border-purple-400/40 text-purple-100 flex items-center gap-2 transition"
          >
            {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-cyan-300" />}
            Extract Campaign Details
          </button>
        </div>
      </div>

      {/* Form + Live Capital Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-8 glass-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Campaign Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Product / Brand</label>
              <input
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Campaign Objective</label>
              <select
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                <option>Product Launch Awareness & Trial</option>
                <option>Conversions & Trial Purchases</option>
                <option>Campus Community Seeding</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Campaign Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              >
                <option>Skincare & Beauty</option>
                <option>College & Youth Lifestyle</option>
                <option>Fitness & Outdoor</option>
                <option>Tech & Gadgets</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Audience</label>
              <input
                required
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Location</label>
              <input
                required
                value={form.target_location}
                onChange={(e) => setForm({ ...form, target_location: e.target.value })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Total Budget (INR)
              </label>
              <input
                type="number"
                min={50000}
                step={10000}
                required
                value={form.total_budget}
                onChange={(e) => setForm({ ...form, total_budget: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Campaign Duration (Days)</label>
              <input
                type="number"
                min={7}
                max={180}
                required
                value={form.duration_days}
                onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/[0.07]">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">Platform Preferences</label>
              <div className="flex gap-2">
                {['Instagram', 'YouTube'].map((p) => {
                  const active = form.platforms.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlatform(p)}
                      className={`px-4 py-2 rounded-xl text-xs font-medium border transition ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-400'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Initial Testing Tranche: <span className="text-purple-300 font-semibold">{form.initial_tranche_pct}%</span>
              </label>
              <input
                type="range"
                min={15}
                max={60}
                step={5}
                value={form.initial_tranche_pct}
                onChange={(e) => setForm({ ...form, initial_tranche_pct: Number(e.target.value) })}
                className="w-full accent-purple-500"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/25 flex items-center gap-2 hover:opacity-95 transition disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              Launch Campaign & Run AI Agents
            </button>
          </div>
        </form>

        {/* Live Tranche Preview */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Live Capital Structure Preview</span>
            </div>
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
              <div className="text-[11px] text-slate-400 uppercase tracking-wider">Total Capital</div>
              <div className="text-2xl font-display font-bold text-white tabular-nums mt-1">
                {formatINR(form.total_budget)}
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-cyan-300">Tranche 1: Initial Testing</div>
                  <div className="text-[11px] text-slate-400">{form.initial_tranche_pct}% deployed upfront</div>
                </div>
                <div className="text-sm font-bold text-white tabular-nums">{formatINR(initAmt)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-purple-300">Tranche 2: Reserved Pool</div>
                  <div className="text-[11px] text-slate-400">{100 - form.initial_tranche_pct}% gated by results</div>
                </div>
                <div className="text-sm font-bold text-white tabular-nums">{formatINR(resAmt)}</div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 leading-relaxed border-t border-white/[0.07] pt-4">
            TrancheWise holds {100 - form.initial_tranche_pct}% of capital in reserve until creators prove traction in Tranche 1, preventing unverified upfront burn.
          </div>
        </div>
      </div>
    </div>
  );
};
