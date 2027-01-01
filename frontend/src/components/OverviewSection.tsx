import React, { useState } from 'react';
import {
  TrendingUp,
  Wallet,
  ShieldAlert,
  Layers,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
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
  const [viewMode, setViewMode] = useState<'forecast' | 'capital3d'>('forecast');
  const [showActivity, setShowActivity] = useState(true);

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
      {/* Header */}
      <div className="surface-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight">
              {campaign.name}
            </h1>
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-green-500/10 text-green-400 border border-green-500/25">
              {campaign.category}
            </span>
          </div>
          <p className="text-xs text-[#9ca3af] mt-1">
            {campaign.brand} • {campaign.target_audience} • {campaign.target_location} •{' '}
            {campaign.platforms.join(' & ')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onNavigate('create')}
            className="px-3.5 py-2 rounded-xl text-xs btn-secondary"
          >
            + New Campaign
          </button>
          <button
            onClick={() => onNavigate(performance_logs.length > 0 ? 'reallocation' : 'performance')}
            className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5"
          >
            <span>{performance_logs.length > 0 ? 'Review Reallocation' : 'Log Test Results'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-2">
            <span>Total Campaign Budget</span>
            <Wallet className="w-4 h-4 text-green-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {formatINR(campaign.total_budget)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#9ca3af]">
            <span>{campaigns.length} active • {campaign.duration_days}d</span>
            <ProvenanceBadge kind="actual" text="Configured" />
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-2">
            <span>Tranche 1 Testing Pool</span>
            <Layers className="w-4 h-4 text-green-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-green-400 tabular-nums">
            {formatINR(initialBudget)}
          </div>
          <div className="mt-2.5 w-full h-1.5 rounded-full bg-[#1e2432] overflow-hidden">
            <div
              className="h-full bg-green-500"
              style={{ width: `${campaign.initial_tranche_pct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#9ca3af] tabular-nums">
            <span>Committed: {formatINR(testingCommitted)}</span>
            <span>Reserved: {formatINR(reservedBudget)}</span>
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-2">
            <span>Predicted Tranche 1 Views</span>
            <TrendingUp className="w-4 h-4 text-green-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {formatCompact(predictedCentralViews)}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#9ca3af] tabular-nums">
            <span>{formatCompact(predictedLowViews)} – {formatCompact(predictedHighViews)}</span>
            <ProvenanceBadge kind="ml" text={`R² ${ml_metrics.r2_score}`} />
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#9ca3af] mb-2">
            <span>Audit & Risk Posture</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-display font-semibold text-white tabular-nums">
            {flaggedCreators.length} Flagged
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="text-[#9ca3af]">
              {testingCreators.length} vetted • {performance_logs.length} logged
            </span>
            <button
              onClick={() => onNavigate('creators')}
              className="text-green-400 hover:underline flex items-center gap-0.5 font-medium"
            >
              Inspect <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabbed Visualization + Active Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 surface-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {viewMode === 'forecast' ? 'Tranche 1 Performance Forecast' : '3D Capital Tranche Ring'}
              </h2>
              <p className="text-xs text-[#9ca3af]">
                {viewMode === 'forecast'
                  ? 'Low (15th pct), Central, and High (85th pct) ML view estimates'
                  : `Actual Spent: ${formatINR(campaign.spent_budget)} • Reserved: ${formatINR(reservedBudget)}`}
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#0c0f14] border border-[#232936] rounded-xl p-1 text-xs">
              <button
                onClick={() => setViewMode('forecast')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  viewMode === 'forecast' ? 'bg-green-500/15 text-green-400' : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                2D Forecast
              </button>
              <button
                onClick={() => setViewMode('capital3d')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  viewMode === 'capital3d' ? 'bg-green-500/15 text-green-400' : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                3D Capital
              </button>
            </div>
          </div>

          {viewMode === 'forecast' ? (
            chartData.length > 0 ? (
              <div className="h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#232936" />
                    <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} interval={0} tick={{ fontSize: 10 }} />
                    <YAxis stroke="#9ca3af" fontSize={11} width={44} tickFormatter={(v) => formatCompact(v)} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131720',
                        borderColor: '#232936',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Low" fill="#374151" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Central" fill="#22c55e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="High" fill="#86efac" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-sm text-[#9ca3af]">
                No creators allocated to Tranche 1 yet.
              </div>
            )
          ) : (
            <div className="h-64 rounded-xl overflow-hidden bg-[#0c0f14] border border-[#232936]">
              {budget3D}
            </div>
          )}
        </div>

        {/* Tranche 1 Roster */}
        <div className="lg:col-span-4 surface-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Tranche 1 Roster ({testingCreators.length})
              </h2>
              <button
                onClick={() => onNavigate('creators')}
                className="text-xs text-green-400 hover:underline"
              >
                Manage →
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {testingCreators.map((c) => (
                <button
                  key={c.creator_id}
                  onClick={() => onNavigate('creators')}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#0c0f14] border border-[#232936] hover:border-[#333c4f] transition text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{c.display_name}</div>
                      <div className="text-[11px] text-[#9ca3af]">{c.platform} • Score {c.decision_score}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-xs font-semibold text-green-400">{formatCompact(c.pred_central)}</div>
                    <div className="text-[10px] text-[#6b7280]">{formatINR(c.initial_allocation_inr)}</div>
                  </div>
                </button>
              ))}
              {testingCreators.length === 0 && (
                <div className="text-xs text-[#9ca3af] py-8 text-center">No creators funded in Tranche 1.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Recent Campaign Activity */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-white whitespace-nowrap">Recent Activity</h2>
            <ProvenanceBadge kind="actual" text="SQLite Log" />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={() => onNavigate('history')} className="text-xs text-green-400 hover:underline whitespace-nowrap">
              Full History
            </button>
            <button
              onClick={() => setShowActivity((v) => !v)}
              className="p-1 rounded-lg text-[#9ca3af] hover:text-white"
              aria-label="Toggle activity"
            >
              {showActivity ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {showActivity && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-52 overflow-y-auto pr-1">
            {activity_logs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#0c0f14] border border-[#232936]"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#f3f4f6]">{log.description}</div>
                    <div className="text-[10px] text-[#6b7280] uppercase mt-0.5">
                      {log.action_type.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-[#6b7280] shrink-0 tabular-nums">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
