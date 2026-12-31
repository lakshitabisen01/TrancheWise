import React from 'react';
import {
  TrendingUp,
  Wallet,
  ShieldAlert,
  Layers,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { Campaign, CampaignDashboardData, NavSection } from '../types';
import { formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface OverviewSectionProps {
  data: CampaignDashboardData;
  campaigns: Campaign[];
  onNavigate: (section: NavSection) => void;
  budget3D?: React.ReactNode;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  data,
  campaigns,
  onNavigate,
  budget3D,
}) => {
  const { campaign, recommendations, performance_logs, activity_logs, ml_metrics } = data;
  const initialBudget = campaign.total_budget * (campaign.initial_tranche_pct / 100);
  const reservedBudget = campaign.total_budget * (campaign.reserved_tranche_pct / 100);
  const testingCreators = recommendations.filter((r) => r.allocation_tier === 'testing');
  const testingCommitted = testingCreators.reduce((s, r) => s + r.initial_allocation_inr, 0);
  const flaggedCreators = recommendations.filter((r) => r.risk_level === 'high');

  const predictedCentralViews = testingCreators.reduce((sum, r) => sum + r.pred_central, 0);
  const predictedLowViews = testingCreators.reduce((sum, r) => sum + r.pred_low, 0);
  const predictedHighViews = testingCreators.reduce((sum, r) => sum + r.pred_high, 0);

  const chartData = testingCreators.map((r) => ({
    name: r.creator_id,
    Low: r.pred_low,
    Central: r.pred_central,
    High: r.pred_high,
  }));

  return (
    <div className="space-y-6">
      {/* Executive Header Banner */}
      <div className="glass-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-purple-500">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
              {campaign.name}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/15 text-purple-200 border border-purple-500/30">
              {campaign.category}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {campaign.brand} • {campaign.target_audience} • {campaign.target_location} • {campaign.platforms.join(' & ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('create')}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-slate-200 transition"
          >
            + New Campaign
          </button>
          <button
            onClick={() => onNavigate(performance_logs.length > 0 ? 'reallocation' : 'performance')}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/20 hover:opacity-95 transition flex items-center gap-1.5"
          >
            <span>{performance_logs.length > 0 ? 'Review Reallocation' : 'Log Test Results'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Campaign Budget</span>
            <Wallet className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {formatINR(campaign.total_budget)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>{campaigns.length} active • {campaign.duration_days}d</span>
            <ProvenanceBadge kind="actual" text="CONFIGURED" />
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Tranche 1 Testing Pool</span>
            <Layers className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {formatINR(initialBudget)}
          </div>
          <div className="mt-2 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-purple-500"
              style={{ width: `${campaign.initial_tranche_pct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>Committed: {formatINR(testingCommitted)}</span>
            <span className="text-purple-300">Reserved: {formatINR(reservedBudget)}</span>
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Predicted Tranche 1 Views</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {formatCompact(predictedCentralViews)}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
            <span>{formatCompact(predictedLowViews)} – {formatCompact(predictedHighViews)}</span>
            <ProvenanceBadge kind="ml" text={`R² ${ml_metrics.r2_score}`} />
          </div>
        </div>

        <div className="glass-card glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Audit & Risk Posture</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {flaggedCreators.length} Flagged
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="text-emerald-400">{testingCreators.length} vetted • {performance_logs.length} logged</span>
            <button
              onClick={() => onNavigate('creators')}
              className="text-cyan-400 hover:underline flex items-center gap-0.5 font-medium"
            >
              Inspect <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: 2D Prediction Chart + 3D Budget Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  Tranche 1 Creator Performance Forecast
                </h2>
                <ProvenanceBadge kind="ml" />
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Low (15th pct), Central, and High (85th pct) ML view estimates — not guaranteed outcomes
              </p>
            </div>
            <button
              onClick={() => onNavigate('creators')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
            >
              All Creators →
            </button>
          </div>

          {chartData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => formatCompact(v)} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070b1c',
                      borderColor: 'rgba(139,92,246,0.35)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Low" fill="#475569" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Central" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="High" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No creators allocated to Tranche 1 yet. Increase testing budget or run agents.
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                3D Capital Tranche Ring
              </h2>
              <p className="text-xs text-slate-400">
                Actual Spent: {formatINR(campaign.spent_budget)}
              </p>
            </div>
            <button
              onClick={() => onNavigate('budget')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
            >
              Configure →
            </button>
          </div>
          <div className="flex-1 min-h-[245px] rounded-xl overflow-hidden bg-[#04060f] border border-white/[0.07]">
            {budget3D}
          </div>
        </div>
      </div>

      {/* Tranche 1 Funded Roster Strip */}
      {testingCreators.length > 0 && (
        <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-white">Tranche 1 Active Creator Roster</div>
            <div className="text-[11px] text-slate-400">
              {testingCreators.length} vetted creators allocated {formatINR(testingCommitted)} (simulated fees)
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {testingCreators.map((c) => (
              <button
                key={c.creator_id}
                onClick={() => onNavigate('creators')}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 transition text-left"
              >
                <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="sm" />
                <div>
                  <div className="text-[11px] font-semibold text-white leading-tight">{c.display_name}</div>
                  <div className="text-[10px] text-emerald-300 tabular-nums">{formatCompact(c.pred_central)} views</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recent Campaign Activity */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-semibold text-white">Recent Campaign Activity</h2>
            <ProvenanceBadge kind="actual" text="SQLITE LOG" />
          </div>
          <button
            onClick={() => onNavigate('history')}
            className="text-xs text-cyan-400 hover:underline"
          >
            Full Audit Trail →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
          {activity_logs.slice(0, 8).map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-medium text-slate-200">{log.description}</div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider mt-0.5">
                    {log.action_type.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-slate-500 shrink-0 tabular-nums">
                <Clock className="w-3 h-3" />
                <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
