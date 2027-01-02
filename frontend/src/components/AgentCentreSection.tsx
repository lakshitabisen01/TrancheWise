import React, { useState, useMemo } from 'react';
import {
  Cpu,
  Radar,
  BrainCircuit,
  ShieldCheck,
  Play,
  Loader2,
  RefreshCw,
  AlertTriangle,
  ArrowUpDown,
  Info,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import type { AgentRun, AgentStatus, MLMetrics } from '../types';
import { api } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';

interface AgentCentreSectionProps {
  campaignId: number;
  agentRuns: AgentRun[];
  mlMetrics: MLMetrics;
  onAgentsCompleted: () => void;
  onRequireAuth?: () => void;
  command3D?: (statuses: Record<string, AgentStatus>) => React.ReactNode;
}

type AuditSortKey = 'risk_score' | 'brand_suitability' | 'spike_ratio' | 'uncertainty_pct';

export const AgentCentreSection: React.FC<AgentCentreSectionProps> = ({
  campaignId,
  agentRuns,
  mlMetrics,
  onAgentsCompleted,
  onRequireAuth,
  command3D,
}) => {
  const [running, setRunning] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [retrainError, setRetrainError] = useState<string | null>(null);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, AgentStatus>>({});
  const [activeAgentTab, setActiveAgentTab] = useState<'trend_scout' | 'influencer_intel' | 'campaign_auditor'>('trend_scout');

  // Campaign Auditor filtering & sorting
  const [auditRiskFilter, setAuditRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [auditSort, setAuditSort] = useState<AuditSortKey>('risk_score');

  const getStatus = (name: 'trend_scout' | 'influencer_intel' | 'campaign_auditor'): AgentStatus => {
    if (liveStatuses[name]) return liveStatuses[name];
    const found = agentRuns.find((a) => a.agent_name === name);
    return found ? found.status : 'idle';
  };

  const statuses: Record<string, AgentStatus> = {
    trend_scout: getStatus('trend_scout'),
    influencer_intel: getStatus('influencer_intel'),
    campaign_auditor: getStatus('campaign_auditor'),
  };

  const handleRunPipeline = async () => {
    setRunning(true);
    setLiveStatuses({ trend_scout: 'analyzing', influencer_intel: 'idle', campaign_auditor: 'idle' });
    try {
      setTimeout(() => {
        setLiveStatuses({ trend_scout: 'completed', influencer_intel: 'analyzing', campaign_auditor: 'idle' });
      }, 450);
      setTimeout(() => {
        setLiveStatuses({ trend_scout: 'completed', influencer_intel: 'completed', campaign_auditor: 'analyzing' });
      }, 900);

      await api.runAgents(campaignId);
      setLiveStatuses({ trend_scout: 'completed', influencer_intel: 'completed', campaign_auditor: 'completed' });
      onAgentsCompleted();
    } catch {
      setLiveStatuses({ trend_scout: 'error', influencer_intel: 'error', campaign_auditor: 'error' });
    } finally {
      setRunning(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    setRetrainError(null);
    try {
      await api.retrainModel();
      onAgentsCompleted();
    } catch (err: any) {
      const msg = err?.message || 'Retraining failed.';
      if (msg.toLowerCase().includes('sign-in') || msg.toLowerCase().includes('session')) {
        onRequireAuth?.();
      } else {
        setRetrainError(msg);
      }
    } finally {
      setRetraining(false);
    }
  };

  const trendRun = agentRuns.find((a) => a.agent_name === 'trend_scout');
  const intelRun = agentRuns.find((a) => a.agent_name === 'influencer_intel');
  const auditRun = agentRuns.find((a) => a.agent_name === 'campaign_auditor');

  const importanceData = Object.entries(mlMetrics.feature_importances || {})
    .slice(0, 6)
    .map(([name, val]) => ({
      feature: name.replace(/_/g, ' '),
      weight: Math.round(val * 100),
    }));

  const auditEntries = useMemo(() => {
    const raw = Object.entries(auditRun?.output_json?.audits || {}).map(([cid, v]: [string, any]) => ({
      cid,
      display_name: v.display_name || cid,
      handle_anon: v.handle_anon || '',
      platform: v.platform || '',
      risk_level: (v.risk_level || 'low') as 'low' | 'medium' | 'high',
      risk_score: Number(v.risk_score ?? 0),
      brand_suitability: Number(v.brand_suitability ?? 0),
      spike_ratio: Number(v.spike_ratio ?? 1),
      coeff_variation: Number(v.coeff_variation ?? 0),
      engagement_volatility: v.engagement_volatility != null ? Number(v.engagement_volatility) : null,
      historical_ctr: v.historical_ctr != null && Number(v.historical_ctr) > 0 ? Number(v.historical_ctr) : null,
      uncertainty_pct: v.uncertainty_pct != null ? Number(v.uncertainty_pct) : null,
      model_confidence: v.model_confidence != null ? Number(v.model_confidence) : null,
      uncertainty_explanation: v.uncertainty_explanation || '',
      risk_flags: Array.isArray(v.risk_flags) ? (v.risk_flags as string[]) : [],
    }));

    const filtered = raw.filter((item) => auditRiskFilter === 'all' || item.risk_level === auditRiskFilter);

    filtered.sort((a, b) => {
      if (auditSort === 'brand_suitability') return a.brand_suitability - b.brand_suitability;
      if (auditSort === 'spike_ratio') return b.spike_ratio - a.spike_ratio;
      if (auditSort === 'uncertainty_pct') return (b.uncertainty_pct ?? -1) - (a.uncertainty_pct ?? -1);
      return b.risk_score - a.risk_score;
    });

    return filtered;
  }, [auditRun, auditRiskFilter, auditSort]);

  const statusPill = (s: AgentStatus) => {
    if (s === 'analyzing') return 'bg-[#159A8C]/15 text-[#0F766B] border-[#159A8C]/40';
    if (s === 'completed') return 'bg-[#159A8C]/12 text-[#159A8C] border-[#159A8C]/30';
    if (s === 'error') return 'bg-[#F08A72]/15 text-[#B5472E] border-[#F08A72]/40';
    return 'bg-[#EFECE4] text-[#4A5B78] border-[#E2DDD2]';
  };

  const riskBadgeStyle = (level: 'low' | 'medium' | 'high') => {
    if (level === 'high') return 'bg-[#F08A72]/20 text-[#B5472E] border-[#F08A72]/50';
    if (level === 'medium') return 'bg-[#E7B85B]/20 text-[#8A6112] border-[#E7B85B]/55';
    return 'bg-[#159A8C]/12 text-[#159A8C] border-[#159A8C]/35';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#172B4D]">AI Agent Command Centre</h1>
          <p className="text-sm text-[#4A5B78] mt-0.5">
            Three specialized agents feed structured signals into the Central Decision Engine.
          </p>
        </div>

        <button
          onClick={handleRunPipeline}
          disabled={running}
          className="px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {running ? 'Executing Pipeline...' : 'Re-Run All AI Agents'}
        </button>
      </div>

      {/* 3D AI Command Centre */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
            <Cpu className="w-4 h-4 text-[#159A8C]" />
            <span>3D AI Intelligence Sphere</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={`px-2 py-0.5 rounded-md border ${statusPill(statuses.trend_scout)}`}>
              Trend Scout: {statuses.trend_scout}
            </span>
            <span className={`px-2 py-0.5 rounded-md border ${statusPill(statuses.influencer_intel)}`}>
              Influencer Intel: {statuses.influencer_intel}
            </span>
            <span className={`px-2 py-0.5 rounded-md border ${statusPill(statuses.campaign_auditor)}`}>
              Campaign Auditor: {statuses.campaign_auditor}
            </span>
          </div>
        </div>
        <div className="h-[320px] rounded-xl overflow-hidden bg-[#F7F5F0] border border-[#E2DDD2]">
          {command3D ? command3D(statuses) : null}
        </div>
      </div>

      {/* Tabbed Agent Inspector */}
      <div className="surface-card rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2DDD2] pb-3">
          <button
            onClick={() => setActiveAgentTab('trend_scout')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'trend_scout'
                ? 'bg-[#159A8C]/12 text-[#159A8C] border border-[#159A8C]/35'
                : 'text-[#4A5B78] hover:text-[#172B4D] bg-[#F7F5F0] border border-[#E2DDD2]'
            }`}
          >
            <Radar className="w-3.5 h-3.5" /> 1. Trend Scout
          </button>
          <button
            onClick={() => setActiveAgentTab('influencer_intel')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'influencer_intel'
                ? 'bg-[#159A8C]/12 text-[#159A8C] border border-[#159A8C]/35'
                : 'text-[#4A5B78] hover:text-[#172B4D] bg-[#F7F5F0] border border-[#E2DDD2]'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" /> 2. Influencer Intel (ML)
          </button>
          <button
            onClick={() => setActiveAgentTab('campaign_auditor')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'campaign_auditor'
                ? 'bg-[#159A8C]/12 text-[#159A8C] border border-[#159A8C]/35'
                : 'text-[#4A5B78] hover:text-[#172B4D] bg-[#F7F5F0] border border-[#E2DDD2]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> 3. Campaign Auditor
          </button>
        </div>

        {activeAgentTab === 'trend_scout' && (
          <div className="space-y-4">
            <p className="text-xs text-[#4A5B78]">{trendRun?.summary || 'Waiting for agent run.'}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(trendRun?.output_json?.emerging_topics || []).map((t: any, i: number) => (
                <div key={i} className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#172B4D]">
                    <span>{t.topic}</span>
                    <span className="text-[#159A8C] tabular-nums">{t.momentum}</span>
                  </div>
                  <p className="text-[11px] text-[#4A5B78] mt-1">{t.insight}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeAgentTab === 'influencer_intel' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#4A5B78]">{intelRun?.summary || 'Waiting for ML model inference.'}</p>
              <div className="flex items-center gap-2">
                <ProvenanceBadge kind="ml" text="Trained GBR" />
                <button
                  onClick={handleRetrain}
                  disabled={retraining}
                  className="px-3 py-1.5 rounded-lg text-xs btn-secondary inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3 h-3 ${retraining ? 'animate-spin text-[#159A8C]' : ''}`} />
                  Retrain Model
                </button>
              </div>
            </div>

            {retrainError && (
              <div className="p-3 rounded-xl bg-[#F08A72]/12 border border-[#F08A72]/45 text-xs text-[#B5472E]">
                {retrainError}
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                <div className="text-[#4A5B78]">Holdout R² / CV</div>
                <div className="text-base font-semibold text-[#172B4D] mt-0.5">
                  {mlMetrics.r2_score} / {mlMetrics.cv_r2_mean ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                <div className="text-[#4A5B78]">MAE (Views)</div>
                <div className="text-base font-semibold text-[#172B4D] mt-0.5">
                  {mlMetrics.mae_views?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                <div className="text-[#4A5B78]">Historical Posts</div>
                <div className="text-base font-semibold text-[#172B4D] mt-0.5">
                  {mlMetrics.total_historical_posts}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                <div className="text-[#4A5B78]">Interval Coverage</div>
                <div className="text-base font-semibold text-[#159A8C] mt-0.5">
                  {Math.round((mlMetrics.interval_coverage || 0) * 100)}%
                </div>
              </div>
            </div>

            {importanceData.length > 0 && (
              <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2]">
                <div className="text-[11px] uppercase tracking-wider text-[#4A5B78] mb-2">
                  Top Feature Importances (%)
                </div>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={importanceData} layout="vertical" margin={{ left: 10, right: 16 }}>
                      <XAxis type="number" hide />
                      <YAxis dataKey="feature" type="category" width={125} stroke="#4A5B78" fontSize={11} />
                      <Tooltip
                        formatter={(v: any) => `${v}%`}
                        contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2DDD2', color: '#172B4D', borderRadius: '10px', fontSize: '11px' }}
                      />
                      <Bar dataKey="weight" fill="#159A8C" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {activeAgentTab === 'campaign_auditor' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#4A5B78]">{auditRun?.summary || 'Waiting for audit.'}</p>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-[#F7F5F0] border border-[#E2DDD2] rounded-xl p-1 text-[11px]">
                  {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setAuditRiskFilter(lvl)}
                      className={`px-2.5 py-1 rounded-lg capitalize font-medium transition ${
                        auditRiskFilter === lvl
                          ? 'bg-[#159A8C]/12 text-[#159A8C]'
                          : 'text-[#4A5B78] hover:text-[#172B4D]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-[#F7F5F0] border border-[#E2DDD2] rounded-xl px-2.5 py-1 text-[11px]">
                  <ArrowUpDown className="w-3 h-3 text-[#76859E]" />
                  <select
                    value={auditSort}
                    onChange={(e) => setAuditSort(e.target.value as AuditSortKey)}
                    className="bg-transparent text-[#172B4D] focus:outline-none"
                  >
                    <option value="risk_score" className="bg-white">Sort: Risk Score</option>
                    <option value="brand_suitability" className="bg-white">Sort: Brand Suitability</option>
                    <option value="spike_ratio" className="bg-white">Sort: Spike Ratio</option>
                    <option value="uncertainty_pct" className="bg-white">Sort: ML Uncertainty</option>
                  </select>
                </div>
              </div>
            </div>

            {auditEntries.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-center text-xs text-[#4A5B78]">
                No creator audit records match the selected risk filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {auditEntries.map((item) => {
                  const spikeWarning = item.spike_ratio > 2.6;
                  return (
                    <div
                      key={item.cid}
                      className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E2DDD2] space-y-3.5"
                    >
                      {/* Header: Clear Identifier + Separated Risk Level & Risk Score */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#172B4D] truncate">
                              {item.display_name}
                            </span>
                            {item.platform && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#EFECE4] text-[#4A5B78] border border-[#E2DDD2]">
                                {item.platform}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[#76859E] mt-0.5 truncate">
                            ID: {item.cid} {item.handle_anon ? `• ${item.handle_anon}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase border ${riskBadgeStyle(
                              item.risk_level
                            )}`}
                          >
                            {item.risk_level} risk
                          </span>
                          <div className="px-2.5 py-1 rounded-lg bg-white border border-[#E2DDD2] text-[11px] tabular-nums">
                            <span className="text-[#4A5B78]">Score: </span>
                            <span className="font-semibold text-[#172B4D]">{item.risk_score.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* 4-Metric Structured Breakdown */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                        <div className="p-2.5 rounded-xl bg-white border border-[#E2DDD2]">
                          <div className="text-[#4A5B78]">Spike Ratio</div>
                          <div
                            className={`font-semibold mt-0.5 flex items-center gap-1 ${
                              spikeWarning ? 'text-[#B5472E]' : 'text-[#172B4D]'
                            }`}
                          >
                            <span>{item.spike_ratio}x</span>
                            {spikeWarning && <AlertTriangle className="w-3 h-3 text-[#C8553D]" />}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white border border-[#E2DDD2]">
                          <div className="text-[#4A5B78]">Dispersion</div>
                          <div className="font-semibold text-[#172B4D] mt-0.5">
                            CV {item.coeff_variation}
                            {item.engagement_volatility != null ? ` • ${Math.round(item.engagement_volatility * 100)}%` : ''}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white border border-[#E2DDD2]">
                          <div className="text-[#4A5B78]">Historical CTR</div>
                          <div
                            className={`font-semibold mt-0.5 ${
                              item.historical_ctr !== null ? 'text-[#172B4D]' : 'text-[#76859E]'
                            }`}
                          >
                            {item.historical_ctr !== null ? `${item.historical_ctr}%` : 'Not available'}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white border border-[#E2DDD2]">
                          <div className="text-[#4A5B78]">ML Uncertainty</div>
                          <div
                            className={`font-semibold mt-0.5 ${
                              (item.uncertainty_pct ?? 0) > 35 ? 'text-[#8A6112]' : 'text-[#159A8C]'
                            }`}
                          >
                            {item.uncertainty_pct != null ? `±${item.uncertainty_pct}%` : 'Not available'}
                          </div>
                        </div>
                      </div>

                      {/* Uncertainty Reliability Context */}
                      {item.uncertainty_explanation && (
                        <div className="p-2.5 rounded-xl bg-white border border-[#E2DDD2] flex items-start gap-2 text-[11px] text-[#4A5B78]">
                          <Info className="w-3.5 h-3.5 text-[#172B4D] shrink-0 mt-0.5" />
                          <span>{item.uncertainty_explanation}</span>
                        </div>
                      )}

                      {/* Audit Explanation & Flags */}
                      <div className="space-y-1">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#76859E]">
                          Audit Findings ({item.risk_flags.length})
                        </div>
                        {item.risk_flags.length > 0 ? (
                          <ul className="list-disc list-inside text-[11px] text-[#172B4D] space-y-1">
                            {item.risk_flags.map((f, idx) => (
                              <li key={idx}>{f}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] text-[#159A8C]">
                            No anomaly or reliability flags detected. Brand suitability {(item.brand_suitability * 100).toFixed(0)}%.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
