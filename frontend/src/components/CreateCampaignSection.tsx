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

  const handleOneSentenceLaunch = async () => {
    const text = nlPrompt.trim();
    if (!text) return;
    setSubmitting(true);
    setError(null);
    try {
      const parsed = await api.parsePrompt(text);
      const created = await api.createCampaign({
        name: parsed.name,
        brand: parsed.brand,
        objective: parsed.objective,
        target_audience: parsed.target_audience,
        category: parsed.category,
        target_location: parsed.target_location,
        total_budget: parsed.total_budget,
        duration_days: parsed.duration_days,
        platforms: parsed.platforms,
        initial_tranche_pct: 30,
        raw_prompt: text,
      });
      onCampaignCreated(created.campaign_id);
    } catch (err: any) {
      setError(err.message || 'Failed to launch campaign from sentence');
    } finally {
      setSubmitting(false);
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
        <h1 className="font-display text-2xl font-semibold text-[#1C2420]">Create Campaign</h1>
        <p className="text-sm text-[#5C645E] mt-1">
          Extract details from a plain-English brief or fill out the structured fields below.
        </p>
      </div>

      {/* Natural Language Extractor */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
            <Sparkles className="w-4 h-4 text-[#1E4D3B]" />
            <span>Natural-Language Brief</span>
          </div>
          {parsedBadge && (
            <span className="inline-flex items-center gap-1 text-xs text-[#1E4D3B] bg-[#1E4D3B]/10 px-2.5 py-0.5 rounded-full border border-[#1E4D3B]/30">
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
              className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F6F3EC] hover:border-[#1E4D3B]/40 border border-[#DED8CC] text-[#5C645E] hover:text-[#1C2420] transition text-left"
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
          <span className="text-xs text-[#545C56]">
            Type one sentence with your goal and budget to generate a full plan immediately, or extract into the form below.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleParse()}
              disabled={parsing || submitting}
              className="px-4 py-2 rounded-xl text-xs btn-secondary inline-flex items-center gap-2"
            >
              {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E4D3B]" /> : <Sparkles className="w-3.5 h-3.5 text-[#1E4D3B]" />}
              Extract Details
            </button>
            <button
              type="button"
              onClick={handleOneSentenceLaunch}
              disabled={submitting || parsing || !nlPrompt.trim()}
              className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
              Generate Plan from Sentence
            </button>
          </div>
        </div>
      </div>

      {/* Form + Live Capital Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-8 surface-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Campaign Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Product / Brand</label>
              <input
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Campaign Objective</label>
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
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Campaign Category</label>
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
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Target Audience</label>
              <input
                required
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Target Location</label>
              <input
                required
                value={form.target_location}
                onChange={(e) => setForm({ ...form, target_location: e.target.value })}
                className="w-full input-dark rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Total Budget (INR)</label>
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
              <label className="block text-xs font-medium text-[#5C645E] mb-1.5">Duration (Days)</label>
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#DED8CC]">
            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-2">Platform Preferences</label>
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
                          ? 'bg-[#1E4D3B]/12 border-[#1E4D3B]/40 text-[#1E4D3B]'
                          : 'bg-[#F6F3EC] border-[#DED8CC] text-[#5C645E]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C645E] mb-2">
                Initial Testing Tranche: <span className="text-[#1E4D3B] font-semibold">{form.initial_tranche_pct}%</span>
              </label>
              <input
                type="range"
                min={15}
                max={60}
                step={5}
                value={form.initial_tranche_pct}
                onChange={(e) => setForm({ ...form, initial_tranche_pct: Number(e.target.value) })}
                className="w-full accent-[#1E4D3B]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#C45D3E]/12 border border-[#C45D3E]/45 text-xs text-[#8A3319]">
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
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
              <Layers className="w-4 h-4 text-[#1E4D3B]" />
              <span>Capital Structure Preview</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]">
              <div className="text-[11px] text-[#5C645E] uppercase tracking-wider">Total Capital</div>
              <div className="text-2xl font-display font-bold text-[#1C2420] tabular-nums mt-1">
                {formatINR(form.total_budget)}
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-[#1E4D3B]/10 border border-[#1E4D3B]/30 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#1E4D3B]">Tranche 1: Initial Testing</div>
                  <div className="text-[11px] text-[#5C645E]">{form.initial_tranche_pct}% deployed upfront</div>
                </div>
                <div className="text-sm font-bold text-[#1C2420] tabular-nums">{formatINR(initAmt)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#1C2420]">Tranche 2: Reserved Pool</div>
                  <div className="text-[11px] text-[#5C645E]">{100 - form.initial_tranche_pct}% gated by results</div>
                </div>
                <div className="text-sm font-bold text-[#1C2420] tabular-nums">{formatINR(resAmt)}</div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#5C645E] leading-relaxed border-t border-[#DED8CC] pt-4">
            {100 - form.initial_tranche_pct}% of capital stays in reserve until creators prove traction in Tranche 1.
          </div>
        </div>
      </div>
    </div>
  );
};
