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
    { name: 'Actual Spent', value: Math.round(spentAmt), color: '#159A8C' },
    { name: 'Committed Testing (Pending Spend)', value: Math.max(0, Math.round(committedTesting - spentAmt)), color: '#45B8AC' },
    { name: 'Unallocated Testing Buffer', value: Math.max(0, Math.round(initialAmt - committedTesting)), color: '#D5CFC2' },
    { name: 'Reserved Tranche (Gated)', value: Math.round(reservedAmt), color: '#172B4D' },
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
          <h1 className="font-display text-2xl font-semibold text-[#172B4D]">Budget Allocation</h1>
          <p className="text-sm text-[#4A5B78] mt-0.5">
            Configure initial testing vs reserved capital. Updates recalculate Tranche 1 commitments.
          </p>
        </div>
        {savedMsg && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#159A8C] bg-[#159A8C]/10 px-3 py-1.5 rounded-full border border-[#159A8C]/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Tranche updated & creators re-allocated
          </span>
        )}
      </div>

      {/* Controls + 3D Budget Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
              <Sliders className="w-4 h-4 text-[#159A8C]" />
              <span>Tranche Configuration</span>
            </div>
            <ProvenanceBadge kind="actual" text="Live State" />
          </div>

          <div>
            <label className="block text-xs text-[#4A5B78] mb-1.5">Total Campaign Budget (INR)</label>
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
              <span className="text-[#172B4D] font-medium">Initial Testing Tranche</span>
              <span className="text-[#159A8C] font-semibold tabular-nums">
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
              className="w-full accent-[#159A8C]"
            />
            <div className="flex items-center justify-between text-[11px] text-[#76859E] mt-1">
              <span>15% Conservative</span>
              <span>30% Default</span>
              <span>65% Aggressive</span>
            </div>
            <div className="mt-2.5 p-2.5 rounded-xl bg-[#159A8C]/10 border border-[#159A8C]/25 text-[11px] text-[#0F766B]">
              Preview: At <strong>{testingPct}%</strong>, Tranche 1 can fund <strong>{previewFundedCount}</strong> vetted creators.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
            <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
              <div className="text-[11px] text-[#4A5B78]">Actual Spent</div>
              <div className="text-base font-semibold text-[#159A8C] mt-0.5">{formatINR(spentAmt)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
              <div className="text-[11px] text-[#4A5B78]">Remaining Budget</div>
              <div className="text-base font-semibold text-[#172B4D] mt-0.5">{formatINR(remainingAmt)}</div>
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
              <h2 className="font-display text-base font-semibold text-[#172B4D]">
                3D Capital Structure
              </h2>
              <p className="text-xs text-[#4A5B78] tabular-nums">
                Total: {formatINR(budgetInput)} • Testing: {formatINR(initialAmt)} • Reserved: {formatINR(reservedAmt)}
              </p>
            </div>
          </div>
          <div className="flex-1 min-h-[290px] rounded-xl overflow-hidden bg-[#F7F5F0] border border-[#E2DDD2]">
            {budget3D}
          </div>
        </div>
      </div>

      {/* Tabbed 2D Charts */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-[#159A8C]" />
            <h3 className="font-display text-sm font-semibold text-[#172B4D]">
              {chartTab === 'breakdown' ? 'Capital Breakdown' : 'Creator-Level Tranche Commitments'}
            </h3>
            {chartTab === 'creators' && <ProvenanceBadge kind="simulated" text="Sim. Fees" />}
          </div>
          <div className="flex items-center gap-1 bg-[#F7F5F0] border border-[#E2DDD2] rounded-xl p-1 text-xs">
            <button
              onClick={() => setChartTab('breakdown')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                chartTab === 'breakdown' ? 'bg-[#159A8C]/12 text-[#159A8C]' : 'text-[#4A5B78] hover:text-[#172B4D]'
              }`}
            >
              Capital Breakdown
            </button>
            <button
              onClick={() => setChartTab('creators')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                chartTab === 'creators' ? 'bg-[#159A8C]/12 text-[#159A8C]' : 'text-[#4A5B78] hover:text-[#172B4D]'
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
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2DDD2', color: '#172B4D', borderRadius: '12px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={creatorAllocData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD2" />
                <XAxis dataKey="name" stroke="#4A5B78" fontSize={12} />
                <YAxis stroke="#4A5B78" fontSize={11} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip
                  formatter={(v: any) => formatINR(Number(v))}
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2DDD2', color: '#172B4D', borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="Testing" stackId="a" fill="#159A8C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Reserved" stackId="a" fill="#CFC8B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
