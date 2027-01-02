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
import { api, formatCompact, formatINR } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';
import { CreatorAvatar } from './CreatorAvatar';

interface OverviewSectionProps {
  data: CampaignDashboardData;
  campaigns: Campaign[];
  onNavigate: (section: NavSection) => void;
  onUpdated?: () => void;
  budget3D?: React.ReactNode;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  data,
  campaigns,
  onNavigate,
  onUpdated,
  budget3D,
}) => {
  const [viewMode, setViewMode] = useState<'forecast' | 'capital3d'>('forecast');
  const [showActivity, setShowActivity] = useState(true);
  const [approvingPlan, setApprovingPlan] = useState(false);

  const handleApprovePlan = async () => {
    setApprovingPlan(true);
    try {
      await api.approvePlan(data.campaign.id);
      onUpdated?.();
    } finally {
      setApprovingPlan(false);
    }
  };

  const { campaign, recommendations, performance_logs, activity_logs, ml_metrics } = data;
  const initialBudget = campaign.total_budget * (campaign.initial_tranche_pct / 100);
  const reservedBudget = campaign.total_budget * (campaign.reserved_tranche_pct / 100);
  const testingCreators = recommendations.filter((r) => r.allocation_tier === 'testing');
  const testingCommitted = testingCreators.reduce((s, r) => s + r.initial_allocation_inr, 0);
  const flaggedCreators = recommendations.filter((r) => r.risk_level === 'high');

  const predictedCentralViews = testingCreators.reduce((sum, r) => sum + r.pred_central, 0);
  const predictedLowViews = testingCreators.reduce((sum, r) => sum + r.pred_low, 0);
  const predictedHighViews = testingCreators.reduce((sum, r) => sum + r.pred_high, 0);

  const chartData = testingCreators
    .filter((r) => r.pred_central > 0 || r.pred_high > 0)
    .map((r) => ({
      name: r.display_name.length > 14 ? `${r.display_name.slice(0, 13)}…` : r.display_name,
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
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#1C2420] tracking-tight">
              {campaign.name}
            </h1>
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#1E4D3B]/10 text-[#1E4D3B] border border-[#1E4D3B]/30">
              {campaign.category}
            </span>
          </div>
          <p className="text-xs text-[#5C645E] mt-1">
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
          {campaign.plan_approved ? (
            <span className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#DDE7E1] text-[#1E4D3B] border border-[#B6CEC0] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tranche 1 Plan Approved
            </span>
          ) : (
            <button
              onClick={handleApprovePlan}
              disabled={approvingPlan}
              className="px-3.5 py-2 rounded-xl text-xs btn-secondary inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4D3B]" />
              <span>{approvingPlan ? 'Approving...' : 'Approve Tranche 1 Plan'}</span>
            </button>
          )}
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
          <div className="flex items-center justify-between text-xs text-[#5C645E] mb-2">
            <span>Total Campaign Budget</span>
            <Wallet className="w-4 h-4 text-[#1E4D3B]" />
          </div>
          <div className="text-2xl font-display font-semibold text-[#1C2420] tabular-nums">
            {formatINR(campaign.total_budget)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#5C645E]">
            <span>{campaigns.length} active • {campaign.duration_days}d</span>
            <ProvenanceBadge kind="actual" text="Configured" />
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5C645E] mb-2">
            <span>Tranche 1 Testing Pool</span>
            <Layers className="w-4 h-4 text-[#1E4D3B]" />
          </div>
          <div className="text-2xl font-display font-semibold text-[#1E4D3B] tabular-nums">
            {formatINR(initialBudget)}
          </div>
          <div className="mt-2.5 w-full h-1.5 rounded-full bg-[#DED8CC] overflow-hidden">
            <div
              className="h-full bg-[#1E4D3B] transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.round((testingCommitted / Math.max(1, initialBudget)) * 100))}%`,
              }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[#5C645E] tabular-nums">
            <span>Committed: {formatINR(testingCommitted)}</span>
            <span>Reserved: {formatINR(reservedBudget)}</span>
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5C645E] mb-2">
            <span>Predicted Tranche 1 Views</span>
            <TrendingUp className="w-4 h-4 text-[#1E4D3B]" />
          </div>
          <div className="text-2xl font-display font-semibold text-[#1C2420] tabular-nums">
            {formatCompact(predictedCentralViews)}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#5C645E] tabular-nums">
            <span>{formatCompact(predictedLowViews)} – {formatCompact(predictedHighViews)}</span>
            <ProvenanceBadge kind="ml" text={`R² ${ml_metrics.r2_score}`} />
          </div>
        </div>

        <div className="surface-card surface-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5C645E] mb-2">
            <span>Audit & Risk Posture</span>
            <ShieldAlert className="w-4 h-4 text-[#8C5A0B]" />
          </div>
          <div className="text-2xl font-display font-semibold text-[#1C2420] tabular-nums">
            {flaggedCreators.length} Flagged
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="text-[#5C645E]">
              {testingCreators.length} vetted • {performance_logs.length} logged
            </span>
            <button
              onClick={() => onNavigate('creators')}
              className="text-[#1E4D3B] hover:underline flex items-center gap-0.5 font-medium"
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
              <h2 className="font-display text-base font-semibold text-[#1C2420]">
                {viewMode === 'forecast' ? 'Tranche 1 Performance Forecast' : '3D Capital Tranche Ring'}
              </h2>
              <p className="text-xs text-[#5C645E]">
                {viewMode === 'forecast'
                  ? 'Low (15th pct), Central, and High (85th pct) ML view estimates'
                  : `Actual Spent: ${formatINR(campaign.spent_budget)} • Reserved: ${formatINR(reservedBudget)}`}
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#F6F3EC] border border-[#DED8CC] rounded-xl p-1 text-xs">
              <button
                onClick={() => setViewMode('forecast')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  viewMode === 'forecast' ? 'bg-[#1E4D3B]/12 text-[#1E4D3B]' : 'text-[#5C645E] hover:text-[#1C2420]'
                }`}
              >
                2D Forecast
              </button>
              <button
                onClick={() => setViewMode('capital3d')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  viewMode === 'capital3d' ? 'bg-[#1E4D3B]/12 text-[#1E4D3B]' : 'text-[#5C645E] hover:text-[#1C2420]'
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
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DED8CC" />
                    <XAxis dataKey="name" stroke="#5C645E" fontSize={11} interval={0} tick={{ fontSize: 10 }} />
                    <YAxis stroke="#5C645E" fontSize={11} width={52} tickFormatter={(v) => formatCompact(v)} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#DED8CC',
                        color: '#1C2420',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Low" fill="#CFC8BA" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Central" fill="#1E4D3B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="High" fill="#1C2420" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-sm text-[#5C645E]">
                No creators allocated to Tranche 1 yet.
              </div>
            )
          ) : (
            <div className="h-64 rounded-xl overflow-hidden bg-[#F6F3EC] border border-[#DED8CC]">
              {budget3D}
            </div>
          )}
        </div>

        {/* Tranche 1 Roster */}
        <div className="lg:col-span-4 surface-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#1C2420]">
                Tranche 1 Roster ({testingCreators.length})
              </h2>
              <button
                onClick={() => onNavigate('creators')}
                className="text-xs text-[#1E4D3B] hover:underline"
              >
                Manage →
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {testingCreators.map((c) => (
                <button
                  key={c.creator_id}
                  onClick={() => onNavigate('creators')}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] hover:border-[#B6CEC0] transition text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreatorAvatar name={c.display_name} photoUrl={c.photo_url} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1C2420] truncate">{c.display_name}</div>
                      <div className="text-[11px] text-[#5C645E]">{c.platform} • Score {c.decision_score}</div>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-xs font-semibold text-[#1E4D3B]">{formatCompact(c.pred_central)}</div>
                    <div className="text-[10px] text-[#545C56]">{formatINR(c.initial_allocation_inr)}</div>
                  </div>
                </button>
              ))}
              {testingCreators.length === 0 && (
                <div className="text-xs text-[#5C645E] py-8 text-center">No creators funded in Tranche 1.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Recent Campaign Activity */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-[#1C2420] whitespace-nowrap">Recent Activity</h2>
            <ProvenanceBadge kind="actual" text="SQLite Log" />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={() => onNavigate('history')} className="text-xs text-[#1E4D3B] hover:underline whitespace-nowrap">
              Full History
            </button>
            <button
              onClick={() => setShowActivity((v) => !v)}
              className="p-1 rounded-lg text-[#5C645E] hover:text-[#1C2420]"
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
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#F6F3EC] border border-[#DED8CC]"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#1E4D3B] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#1C2420]">{log.description}</div>
                    <div className="text-[10px] text-[#545C56] uppercase mt-0.5">
                      {log.action_type.replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-[#545C56] shrink-0 tabular-nums">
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
