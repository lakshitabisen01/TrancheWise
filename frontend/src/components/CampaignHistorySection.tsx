import React from 'react';
import { History, CheckCircle2, Clock } from 'lucide-react';
import type { ActivityLog, Campaign, ReallocationProposal } from '../types';
import { formatINR } from '../api';

interface CampaignHistorySectionProps {
  campaigns: Campaign[];
  proposals: ReallocationProposal[];
  activityLogs: ActivityLog[];
  onSelectCampaign: (id: number) => void;
}

export const CampaignHistorySection: React.FC<CampaignHistorySectionProps> = ({
  campaigns,
  proposals,
  activityLogs,
  onSelectCampaign,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Campaign History & Audit Trail</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Full record of created campaigns, tranche adjustments, reallocation approvals, and agent runs.
        </p>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-indigo-500/15 text-sm font-semibold text-white">
          All Campaigns ({campaigns.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400 bg-slate-900/50">
                <th className="py-3 px-4">Campaign</th>
                <th className="py-3 px-3">Category & Audience</th>
                <th className="py-3 px-3">Total Budget</th>
                <th className="py-3 px-3">Tranche Split</th>
                <th className="py-3 px-3">Created</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/30">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">{c.name}</div>
                    <div className="text-[11px] text-slate-400">{c.brand}</div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-300">
                    {c.category} • {c.target_audience}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-cyan-300">{formatINR(c.total_budget)}</td>
                  <td className="py-3.5 px-3 text-slate-300">
                    {c.initial_tranche_pct}% / {c.reserved_tranche_pct}%
                  </td>
                  <td className="py-3.5 px-3 text-slate-400">
                    {new Date(c.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => onSelectCampaign(c.id)}
                      className="px-3 py-1 rounded-lg bg-purple-600/25 border border-purple-500/35 text-purple-200 hover:bg-purple-600/40"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <History className="w-4 h-4 text-purple-400" />
            <span>Reallocation Decisions ({proposals.length})</span>
          </div>
          {proposals.length > 0 ? (
            <div className="space-y-2.5">
              {proposals.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-slate-900/65 border border-slate-800 text-xs">
                  <div className="flex items-center justify-between font-semibold text-white">
                    <span>Proposal #{p.id}</span>
                    <span className="uppercase text-[10px] text-cyan-300">{p.status}</span>
                  </div>
                  <p className="text-slate-400 mt-1">{p.summary_reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-6 text-center">No reallocation proposals yet for this campaign.</p>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
            <span>System Event Log</span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {activityLogs.map((al) => (
              <div key={al.id} className="p-2.5 rounded-xl bg-slate-900/55 border border-slate-800/80 text-xs flex items-start justify-between gap-2">
                <span className="text-slate-300">{al.description}</span>
                <span className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(al.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
