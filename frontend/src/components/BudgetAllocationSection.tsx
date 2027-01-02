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
  const [chartTab, setChartTab] = useState<'breakdown' | 'creators'>('breakdown');

  useEffect(() => {
    setTestingPct(campaign.initial_tranche_pct);
    setBudgetInput(campaign.total_budget);
  }, [campaign.id, campaign.initial_tranche_pct, campaign.total_budget]);

  const initialAmt = budgetInput * (testingPct / 100);
  const reservedAmt = budgetInput * ((100 - testingPct) / 100);
  const spentAmt = campaign.spent_budget;
  const remainingAmt = Math.max(0, budgetInput - spentAmt);
  const committedTesting = recommendations.reduce((s, r) => s + r.initial_allocation_inr, 0);

  const previewFundedCount = useMemo(() => {
    let rem = initialAmt;
    let count = 0;
    for (const r of recommendations) {
      if (r.simulated_cost_inr > 0 && r.risk_level !== 'high' && r.decision_score >= 55 && rem >= r.simulated_cost_inr) {
        rem -= r.simulated_cost_inr;
        count++;
      }
    }
    return count;
  }, [initialAmt, recommendations]);

  const pieData = [
    { name: 'Actual Spent', value: Math.round(spentAmt), color: '#4F46E5' },
    { name: 'Committed Testing (Pending Spend)', value: Math.max(0, Math.round(committedTesting - spentAmt)), color: '#818CF8' },
    { name: 'Unallocated Testing Buffer', value: Math.max(0, Math.round(initialAmt - committedTesting)), color: '#CBD5E1' },
    { name: 'Reserved Tranche (Gated)', value: Math.round(reservedAmt), color: '#0F172A' },
  ].filter((d) => d.value > 0);

  const creatorAllocData = recommendations
    .filter((r) => r.initial_allocation_inr > 0 || r.reserved_allocation_inr > 0)
    .map((r) => ({
      name: r.display_name.length > 14 ? `${r.display_name.slice(0, 13)}…` : r.display_name,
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
          <h1 className="font-display text-2xl font-semibold text-[#0F172A]">Budget Allocation</h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Configure initial testing vs reserved capital. Updates recalculate Tranche 1 commitments.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#4F46E5] bg-[#4F46E5]/10 px-3 py-1.5 rounded-full border border-[#4F46E5]/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Tranche updated & creators re-allocated
          </span>
        )}
      </div>

      {/* Controls + 3D Budget Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Sliders className="w-4 h-4 text-[#4F46E5]" />
              <span>Tranche Configuration</span>
            </div>
            <ProvenanceBadge kind="actual" text="Live State" />
          </div>

          <div>
            <label className="block text-xs text-[#475569] mb-1.5">Total Campaign Budget (INR)</label>
            <input
              type="number"
              min={100000}
              step={50000}
              value={budgetInput}
              onChange={(e) => setBudgetInput(Number(e.target.value))}
              className="w-full input-dark rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#0F172A] font-medium">Initial Testing Tranche</span>
              <span className="text-[#4F46E5] font-semibold tabular-nums">
                {testingPct}% ({formatINR(initialAmt)})
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={65}
              step={5}
              value={testingPct}
              onChange={(e) => setTestingPct(Number(e.target.value))}
              className="w-full accent-[#4F46E5]"
            />
            <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1">
              <span>15% Conservative</span>
              <span>30% Default</span>
              <span>65% Aggressive</span>
            </div>
            <div className="mt-2.5 p-2.5 rounded-xl bg-[#4F46E5]/10 border border-[#4F46E5]/25 text-[11px] text-[#4338CA]">
              Preview: At <strong>{testingPct}%</strong>, Tranche 1 can fund <strong>{previewFundedCount}</strong> vetted {previewFundedCount === 1 ? 'creator' : 'creators'}.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="text-[11px] text-[#475569]">Actual Spent</div>
              <div className="text-base font-semibold text-[#4F46E5] mt-0.5">{formatINR(spentAmt)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="text-[11px] text-[#475569]">Remaining Budget</div>
              <div className="text-base font-semibold text-[#0F172A] mt-0.5">{formatINR(remainingAmt)}</div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-2.5 rounded-xl text-xs btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Apply Tranche Split & Recalculate
          </button>
        </div>

        <div className="lg:col-span-7 surface-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                3D Capital Structure
              </h2>
              <p className="text-xs text-[#475569] tabular-nums">
                Total: {formatINR(budgetInput)} • Testing: {formatINR(initialAmt)} • Reserved: {formatINR(reservedAmt)}
              </p>
            </div>
          </div>
          <div className="flex-1 min-h-[290px] rounded-xl overflow-hidden bg-[#F8FAFC] border border-[#E2E8F0]">
            {budget3D}
          </div>
        </div>
      </div>

      {/* Tabbed 2D Charts */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-[#4F46E5]" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {chartTab === 'breakdown' ? 'Capital Breakdown' : 'Creator-Level Tranche Commitments'}
            </h3>
            {chartTab === 'creators' && <ProvenanceBadge kind="simulated" text="Sim. Fees" />}
          </div>
          <div className="flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-1 text-xs">
            <button
              onClick={() => setChartTab('breakdown')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                chartTab === 'breakdown' ? 'bg-[#4F46E5]/12 text-[#4F46E5]' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Capital Breakdown
            </button>
            <button
              onClick={() => setChartTab('creators')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                chartTab === 'creators' ? 'bg-[#4F46E5]/12 text-[#4F46E5]' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              By Creator
            </button>
          </div>
        </div>

        <div className="h-64">
          {chartTab === 'breakdown' ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={3}>
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any) => formatINR(Number(v))}
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={creatorAllocData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                <YAxis stroke="#475569" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip
                  formatter={(v: any) => formatINR(Number(v))}
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="Testing" stackId="a" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Reserved" stackId="a" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
