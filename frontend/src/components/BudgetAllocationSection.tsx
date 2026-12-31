import React, { useState, useEffect, useMemo } from 'react';
import { PieChart as PieIcon, Sliders, Loader2, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import type { Campaign, CreatorRecommendation } from '../types';
import { api, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';

interface BudgetAllocationSectionProps {
  campaign: Campaign;
  recommendations: CreatorRecommendation[];
  onUpdated: () => void;
  budget3D?: React.ReactNode;
}

export const BudgetAllocationSection: React.FC<BudgetAllocationSectionProps> = ({
  campaign,
  recommendations,
  onUpdated,
  budget3D,
}) => {
  const [testingPct, setTestingPct] = useState(campaign.initial_tranche_pct);
  const [budgetInput, setBudgetInput] = useState(campaign.total_budget);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setTestingPct(campaign.initial_tranche_pct);
    setBudgetInput(campaign.total_budget);
  }, [campaign.id, campaign.initial_tranche_pct, campaign.total_budget]);

  const initialAmt = budgetInput * (testingPct / 100);
  const reservedAmt = budgetInput * ((100 - testingPct) / 100);
  const spentAmt = campaign.spent_budget;
  const remainingAmt = Math.max(0, budgetInput - spentAmt);
  const committedTesting = recommendations.reduce((s, r) => s + r.initial_allocation_inr, 0);

  // Live affordability preview as manager adjusts slider
  const previewFundedCount = useMemo(() => {
    let rem = initialAmt;
    let count = 0;
    for (const r of recommendations) {
      if (r.risk_level !== 'high' && r.decision_score >= 55 && rem >= r.simulated_cost_inr) {
        rem -= r.simulated_cost_inr;
        count++;
      }
    }
    return count;
  }, [initialAmt, recommendations]);

  const pieData = [
    { name: 'Actual Spent', value: Math.round(spentAmt), color: '#10b981' },
    { name: 'Committed Testing (Pending Spend)', value: Math.max(0, Math.round(committedTesting - spentAmt)), color: '#06b6d4' },
    { name: 'Unallocated Testing Buffer', value: Math.max(0, Math.round(initialAmt - committedTesting)), color: '#3b82f6' },
    { name: 'Reserved Tranche (Gated)', value: Math.round(reservedAmt), color: '#8b5cf6' },
  ].filter((d) => d.value > 0);

  const creatorAllocData = recommendations
    .filter((r) => r.initial_allocation_inr > 0 || r.reserved_allocation_inr > 0)
    .map((r) => ({
      name: r.creator_id,
      Testing: r.initial_allocation_inr,
      Reserved: r.reserved_allocation_inr,
    }));

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(false);
    try {
      await api.updateTranche(campaign.id, testingPct, budgetInput);
      setSavedMsg(true);
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Tranche Budget Allocation</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Configure initial testing vs reserved capital. Changes re-run the Central Decision Engine in real time.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/15 px-3 py-1.5 rounded-full border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Tranche updated & creators re-allocated
          </span>
        )}
      </div>

      {/* Interactive Controls + 3D Budget Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Tranche Configuration</span>
            </div>
            <ProvenanceBadge kind="actual" text="LIVE STATE" />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Total Campaign Budget (INR)
            </label>
            <input
              type="number"
              min={100000}
              step={50000}
              value={budgetInput}
              onChange={(e) => setBudgetInput(Number(e.target.value))}
              className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 text-sm text-white tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-300 font-medium">Initial Testing Tranche</span>
              <span className="text-cyan-300 font-semibold tabular-nums">{testingPct}% ({formatINR(initialAmt)})</span>
            </div>
            <input
              type="range"
              min={15}
              max={65}
              step={5}
              value={testingPct}
              onChange={(e) => setTestingPct(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
              <span>15% (Conservative)</span>
              <span>30% (Default)</span>
              <span>65% (Aggressive)</span>
            </div>
            <div className="mt-2.5 p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-[11px] text-cyan-200">
              Preview: At <strong>{testingPct}%</strong>, Tranche 1 can fund <strong>{previewFundedCount}</strong> vetted creators (simulated fees).
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-emerald-500/20">
              <div className="text-[11px] text-slate-400">Actual Spent</div>
              <div className="text-base font-semibold text-emerald-300 mt-0.5">{formatINR(spentAmt)}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-purple-500/20">
              <div className="text-[11px] text-slate-400">Remaining Budget</div>
              <div className="text-base font-semibold text-purple-300 mt-0.5">{formatINR(remainingAmt)}</div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Apply Tranche Split & Recalculate
          </button>
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                3D Campaign Capital Structure
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                Total: {formatINR(budgetInput)} • Testing: {formatINR(initialAmt)} • Reserved: {formatINR(reservedAmt)}
              </p>
            </div>
          </div>
          <div className="flex-1 min-h-[295px] rounded-xl overflow-hidden bg-[#04060f] border border-white/[0.07]">
            {budget3D}
          </div>
        </div>
      </div>

      {/* 2D Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <PieIcon className="w-4 h-4 text-purple-400" />
            <h3 className="font-display text-sm font-semibold text-white">2D Capital Breakdown</h3>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) => formatINR(Number(v))}
                  contentStyle={{ backgroundColor: '#070b1c', borderColor: 'rgba(139,92,246,0.4)', borderRadius: '12px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Creator-Level Tranche Commitments (INR)
            </h3>
            <ProvenanceBadge kind="simulated" text="SIM. FEES" />
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={creatorAllocData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip
                  formatter={(v: any) => formatINR(Number(v))}
                  contentStyle={{ backgroundColor: '#070b1c', borderColor: 'rgba(139,92,246,0.4)', borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="Testing" stackId="a" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Reserved" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
