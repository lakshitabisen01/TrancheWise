import React, { useState } from 'react';
import { Cpu, Radar, BrainCircuit, ShieldCheck, Play, Loader2, RefreshCw } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import type { AgentRun, AgentStatus, MLMetrics } from '../types';
import { api } from '../api';
import { ProvenanceBadge } from './ProvenanceBadge';

interface AgentCentreSectionProps {
  campaignId: number;
  agentRuns: AgentRun[];
  mlMetrics: MLMetrics;
  onAgentsCompleted: () => void;
  command3D?: (statuses: Record<string, AgentStatus>) => React.ReactNode;
}

export const AgentCentreSection: React.FC<AgentCentreSectionProps> = ({
  campaignId,
  agentRuns,
  mlMetrics,
  onAgentsCompleted,
  command3D,
}) => {
  const [running, setRunning] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, AgentStatus>>({});
  const [activeAgentTab, setActiveAgentTab] = useState<'trend_scout' | 'influencer_intel' | 'campaign_auditor'>('trend_scout');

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
    try {
      await api.retrainModel();
      onAgentsCompleted();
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

  const statusPill = (s: AgentStatus) => {
    if (s === 'analyzing') return 'bg-green-500/20 text-green-300 border-green-500/40';
    if (s === 'completed') return 'bg-green-500/12 text-green-400 border-green-500/25';
    if (s === 'error') return 'bg-rose-500/12 text-rose-300 border-rose-500/25';
    return 'bg-[#181d28] text-[#9ca3af] border-[#232936]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">AI Agent Command Centre</h1>
          <p className="text-sm text-[#9ca3af] mt-0.5">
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
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-green-400" />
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
        <div className="h-[320px] rounded-xl overflow-hidden bg-[#0c0f14] border border-[#232936]">
          {command3D ? command3D(statuses) : null}
        </div>
      </div>

      {/* Tabbed Agent Inspector (Decluttered) */}
      <div className="surface-card rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#232936] pb-3">
          <button
            onClick={() => setActiveAgentTab('trend_scout')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'trend_scout'
                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                : 'text-[#9ca3af] hover:text-white bg-[#0c0f14] border border-[#232936]'
            }`}
          >
            <Radar className="w-3.5 h-3.5" /> 1. Trend Scout
          </button>
          <button
            onClick={() => setActiveAgentTab('influencer_intel')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'influencer_intel'
                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                : 'text-[#9ca3af] hover:text-white bg-[#0c0f14] border border-[#232936]'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" /> 2. Influencer Intel (ML)
          </button>
          <button
            onClick={() => setActiveAgentTab('campaign_auditor')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition ${
              activeAgentTab === 'campaign_auditor'
                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                : 'text-[#9ca3af] hover:text-white bg-[#0c0f14] border border-[#232936]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> 3. Campaign Auditor
          </button>
        </div>

        {activeAgentTab === 'trend_scout' && (
          <div className="space-y-4">
            <p className="text-xs text-[#9ca3af]">{trendRun?.summary || 'Waiting for agent run.'}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(trendRun?.output_json?.emerging_topics || []).map((t: any, i: number) => (
                <div key={i} className="p-3.5 rounded-xl bg-[#0c0f14] border border-[#232936] text-xs">
                  <div className="flex items-center justify-between font-semibold text-white">
                    <span>{t.topic}</span>
                    <span className="text-green-400 tabular-nums">{t.momentum}</span>
                  </div>
                  <p className="text-[11px] text-[#9ca3af] mt-1">{t.insight}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeAgentTab === 'influencer_intel' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#9ca3af]">{intelRun?.summary || 'Waiting for ML model inference.'}</p>
              <div className="flex items-center gap-2">
                <ProvenanceBadge kind="ml" text="Trained GBR" />
                <button
                  onClick={handleRetrain}
                  disabled={retraining}
                  className="px-3 py-1.5 rounded-lg text-xs btn-secondary inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3 h-3 ${retraining ? 'animate-spin text-green-400' : ''}`} />
                  Retrain Model
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                <div className="text-[#9ca3af]">Holdout R² / CV</div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {mlMetrics.r2_score} / {mlMetrics.cv_r2_mean ?? '—'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                <div className="text-[#9ca3af]">MAE (Views)</div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {mlMetrics.mae_views?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                <div className="text-[#9ca3af]">Historical Posts</div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {mlMetrics.total_historical_posts}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936]">
                <div className="text-[#9ca3af]">Interval Coverage</div>
                <div className="text-base font-semibold text-green-400 mt-0.5">
                  {Math.round((mlMetrics.interval_coverage || 0) * 100)}%
                </div>
              </div>
            </div>

            {importanceData.length > 0 && (
              <div className="p-4 rounded-xl bg-[#0c0f14] border border-[#232936]">
                <div className="text-[11px] uppercase tracking-wider text-[#9ca3af] mb-2">
                  Top Feature Importances (%)
                </div>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={importanceData} layout="vertical" margin={{ left: 10, right: 16 }}>
                      <XAxis type="number" hide />
                      <YAxis dataKey="feature" type="category" width={125} stroke="#9ca3af" fontSize={11} />
                      <Tooltip
                        formatter={(v: any) => `${v}%`}
                        contentStyle={{ backgroundColor: '#131720', borderColor: '#232936', borderRadius: '10px', fontSize: '11px' }}
                      />
                      <Bar dataKey="weight" fill="#22c55e" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {activeAgentTab === 'campaign_auditor' && (
          <div className="space-y-4">
            <p className="text-xs text-[#9ca3af]">{auditRun?.summary || 'Waiting for audit.'}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(auditRun?.output_json?.audits || {})
                .filter(([, v]: [string, any]) => v.risk_flags?.length > 0)
                .map(([cid, v]: [string, any]) => (
                  <div key={cid} className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs">
                    <div className="flex items-center justify-between font-semibold text-amber-200">
                      <span>{cid}</span>
                      <span className="uppercase text-[10px]">
                        {v.risk_level} risk {v.spike_ratio ? `• ${v.spike_ratio}x spike` : ''}
                      </span>
                    </div>
                    <ul className="list-disc list-inside text-[11px] text-amber-100/80 mt-1.5 space-y-0.5">
                      {v.risk_flags.map((f: string, idx: number) => (
                        <li key={idx}>{f}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
