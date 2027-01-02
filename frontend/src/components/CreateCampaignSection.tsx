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
        <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Create Campaign</h1>
        <p className="text-sm text-[#475569] mt-1">
          Extract details from a plain-English brief or fill out the structured fields below.
        </p>
      </div>

      {/* Natural Language Extractor */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Sparkles className="w-4 h-4 text-[#4F46E5]" />
            <span>Natural-Language Brief</span>
          </div>
          {parsedBadge && (
            <span className="inline-flex items-center gap-1 text-xs text-[#4F46E5] bg-[#4F46E5]/10 px-2.5 py-0.5 rounded-full border border-[#4F46E5]/30">
              <CheckCircle2 className="w-3.5 h-3.5" /> Extracted into form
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
              className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:border-[#4F46E5]/40 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition text-left"
            >
              Preset {i + 1}: {b.slice(0, 46)}...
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
          className="w-full input-dark rounded-xl p-3 text-sm placeholder-[#6b7280]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#64748B]">
            Extracts budget, audience, category, location, duration & platforms.
          </span>
          <button
            type="button"
            onClick={() => handleParse()}
            disabled={parsing}
            className="px-4 py-2 rounded-xl text-xs btn-secondary inline-flex items-center gap-2"
          >
            {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4F46E5]" /> : <Sparkles className="w-3.5 h-3.5 text-[#4F46E5]" />}
            Extract Details
          </button>
        </div>
      </div>

      {/* Form + Live Capital Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Campaign Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Product / Brand</label>
              <input
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Campaign Objective</label>
              <select
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              >
                <option>Product Launch Awareness & Trial</option>
                <option>Conversions & Trial Purchases</option>
                <option>Campus Community Seeding</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Campaign Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              >
                <option>Skincare & Beauty</option>
                <option>College & Youth Lifestyle</option>
                <option>Fitness & Outdoor</option>
                <option>Tech & Gadgets</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Target Audience</label>
              <input
                required
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Target Location</label>
              <input
                required
                value={form.target_location}
                onChange={(e) => setForm({ ...form, target_location: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Total Budget (INR)</label>
              <input
                type="number"
                min={50000}
                step={10000}
                required
                value={form.total_budget}
                onChange={(e) => setForm({ ...form, total_budget: Number(e.target.value) })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1.5">Duration (Days)</label>
              <input
                type="number"
                min={7}
                max={180}
                required
                value={form.duration_days}
                onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E2E8F0]">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-2">Platform Preferences</label>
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
                          ? 'bg-[#4F46E5]/12 border-[#4F46E5]/40 text-[#4F46E5]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-2">
                Initial Testing Tranche: <span className="text-[#4F46E5] font-semibold">{form.initial_tranche_pct}%</span>
              </label>
              <input
                type="range"
                min={15}
                max={60}
                step={5}
                value={form.initial_tranche_pct}
                onChange={(e) => setForm({ ...form, initial_tranche_pct: Number(e.target.value) })}
                className="w-full accent-[#4F46E5]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#DC2626]/12 border border-[#DC2626]/45 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl text-sm btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              Launch Campaign & Run AI Agents
            </button>
          </div>
        </form>

        <div className="lg:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Layers className="w-4 h-4 text-[#4F46E5]" />
              <span>Capital Structure Preview</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="text-[11px] text-[#475569] uppercase tracking-wider">Total Capital</div>
              <div className="text-2xl font-display font-bold text-[#0F172A] tabular-nums mt-1">
                {formatINR(form.total_budget)}
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-[#4F46E5]/10 border border-[#4F46E5]/30 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#4F46E5]">Tranche 1: Initial Testing</div>
                  <div className="text-[11px] text-[#475569]">{form.initial_tranche_pct}% deployed upfront</div>
                </div>
                <div className="text-sm font-bold text-[#0F172A] tabular-nums">{formatINR(initAmt)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#0F172A]">Tranche 2: Reserved Pool</div>
                  <div className="text-[11px] text-[#475569]">{100 - form.initial_tranche_pct}% gated by results</div>
                </div>
                <div className="text-sm font-bold text-[#0F172A] tabular-nums">{formatINR(resAmt)}</div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#475569] leading-relaxed border-t border-[#E2E8F0] pt-4">
            {100 - form.initial_tranche_pct}% of capital stays in reserve until creators prove traction in Tranche 1.
          </div>
        </div>
      </div>
    </div>
  );
};
