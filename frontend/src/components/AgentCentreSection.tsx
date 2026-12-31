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
    setLiveStatuses({
      trend_scout: 'analyzing',
      influencer_intel: 'idle',
      campaign_auditor: 'idle',
    });

    try {
      setTimeout(() => {
        setLiveStatuses({
          trend_scout: 'completed',
          influencer_intel: 'analyzing',
          campaign_auditor: 'idle',
        });
      }, 450);

      setTimeout(() => {
        setLiveStatuses({
          trend_scout: 'completed',
          influencer_intel: 'completed',
          campaign_auditor: 'analyzing',
        });
      }, 900);

      await api.runAgents(campaignId);
      setLiveStatuses({
        trend_scout: 'completed',
        influencer_intel: 'completed',
        campaign_auditor: 'completed',
      });
      onAgentsCompleted();
    } catch {
      setLiveStatuses({
        trend_scout: 'error',
        influencer_intel: 'error',
        campaign_auditor: 'error',
      });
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
    if (s === 'analyzing') return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50 animate-pulse';
    if (s === 'completed') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    if (s === 'error') return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
    return 'bg-slate-800 text-slate-400 border-slate-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">AI Agent Command Centre</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live orchestration of Trend Scout, Influencer Intel (ML), and Campaign Auditor into the Central Decision Engine.
          </p>
        </div>

        <button
          onClick={handleRunPipeline}
          disabled={running}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg shadow-purple-500/25 flex items-center gap-2 hover:opacity-95 transition disabled:opacity-50"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {running ? 'Executing Agent Pipeline...' : 'Re-Run All AI Agents'}
        </button>
      </div>

      {/* 3D AI Command Centre */}
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-purple-400" />
            <span>3D AI Intelligence Sphere & Agent Topology</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={`px-2 py-0.5 rounded-full border ${statusPill(statuses.trend_scout)}`}>
              Trend Scout: {statuses.trend_scout}
            </span>
            <span className={`px-2 py-0.5 rounded-full border ${statusPill(statuses.influencer_intel)}`}>
              Influencer Intel: {statuses.influencer_intel}
            </span>
            <span className={`px-2 py-0.5 rounded-full border ${statusPill(statuses.campaign_auditor)}`}>
              Campaign Auditor: {statuses.campaign_auditor}
            </span>
          </div>
        </div>
        <div className="h-[340px] rounded-xl overflow-hidden bg-[#04060f] border border-white/[0.07]">
          {command3D ? command3D(statuses) : null}
        </div>
      </div>

      {/* Structured Agent Outputs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Trend Scout */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30">
                <Radar className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">1. Trend Scout</h3>
                <div className="text-[11px] text-slate-400">SQLite ROAS & Topic Velocity</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded-md border text-[10px] uppercase ${statusPill(statuses.trend_scout)}`}>
              {statuses.trend_scout}
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {trendRun?.summary || 'Waiting for agent run.'}
          </p>

          <div className="space-y-2">
            {(trendRun?.output_json?.emerging_topics || []).map((t: any, i: number) => (
              <div key={i} className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] text-xs">
                <div className="flex items-center justify-between font-medium text-slate-100">
                  <span>{t.topic}</span>
                  <span className="text-cyan-400 font-semibold tabular-nums">{t.momentum}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{t.insight}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Influencer Intel (Genuine ML) */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/30">
                <BrainCircuit className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">2. Influencer Intel</h3>
                <div className="text-[11px] text-slate-400">Scikit-Learn ML Forecaster</div>
              </div>
            </div>
            <ProvenanceBadge kind="ml" text="TRAINED GBR" />
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {intelRun?.summary || 'Waiting for ML model inference.'}
          </p>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-purple-500/25 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-purple-300">Model Validation Metrics</span>
              <button
                onClick={handleRetrain}
                disabled={retraining}
                className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${retraining ? 'animate-spin' : ''}`} />
                Retrain
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
              <div className="p-2 rounded-lg bg-slate-950/70">
                <div className="text-slate-400">Holdout R² / 5-Fold CV</div>
                <div className="text-white font-semibold text-sm">
                  {mlMetrics.r2_score} / {mlMetrics.cv_r2_mean ?? '—'}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/70">
                <div className="text-slate-400">MAE (Views)</div>
                <div className="text-white font-semibold text-sm">{mlMetrics.mae_views?.toLocaleString()}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/70">
                <div className="text-slate-400">Historical Posts</div>
                <div className="text-white font-semibold text-sm">{mlMetrics.total_historical_posts}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/70">
                <div className="text-slate-400">Interval Coverage</div>
                <div className="text-white font-semibold text-sm">{Math.round((mlMetrics.interval_coverage || 0) * 100)}%</div>
              </div>
            </div>

            {importanceData.length > 0 && (
              <div className="pt-2 border-t border-white/[0.06]">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
                  Top Feature Importances (%)
                </div>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={importanceData} layout="vertical" margin={{ left: 10, right: 10 }}>
                      <XAxis type="number" hide />
                      <YAxis dataKey="feature" type="category" width={105} stroke="#94a3b8" fontSize={10} />
                      <Tooltip
                        formatter={(v: any) => `${v}%`}
                        contentStyle={{ backgroundColor: '#070b1c', borderColor: 'rgba(139,92,246,0.35)', borderRadius: '10px', fontSize: '11px' }}
                      />
                      <Bar dataKey="weight" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. Campaign Auditor */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-white">3. Campaign Auditor</h3>
                <div className="text-[11px] text-slate-400">Statistical Anomaly Detection</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded-md border text-[10px] uppercase ${statusPill(statuses.campaign_auditor)}`}>
              {statuses.campaign_auditor}
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {auditRun?.summary || 'Waiting for audit.'}
          </p>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {Object.entries(auditRun?.output_json?.audits || {})
              .filter(([, v]: [string, any]) => v.risk_flags?.length > 0)
              .map(([cid, v]: [string, any]) => (
                <div key={cid} className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs">
                  <div className="flex items-center justify-between font-semibold text-amber-200">
                    <span>{cid}</span>
                    <span className="uppercase text-[10px]">
                      {v.risk_level} risk {v.spike_ratio ? `• ${v.spike_ratio}x spike` : ''}
                    </span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-amber-100/80 mt-1 space-y-0.5">
                    {v.risk_flags.map((f: string, idx: number) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
