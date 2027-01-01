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
        <h1 className="font-display text-2xl font-semibold text-white">Campaign History</h1>
        <p className="text-sm text-[#9ca3af] mt-0.5">
          Audit trail of created campaigns, reallocation proposals, and system events.
        </p>
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#232936] text-sm font-semibold text-white">
          All Campaigns ({campaigns.length})
        </div>
        <div className="sm:hidden divide-y divide-[#232936]">
          {campaigns.map((c) => (
            <div key={c.id} className="p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{c.name}</div>
                  <div className="text-[11px] text-[#9ca3af] truncate">{c.brand}</div>
                </div>
                <button
                  onClick={() => onSelectCampaign(c.id)}
                  className="px-3 py-1.5 rounded-lg btn-secondary text-xs shrink-0"
                >
                  Inspect
                </button>
              </div>
              <div className="text-[11px] text-[#d1d5db]">
                {c.category} • {c.target_audience}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#9ca3af]">
                <span className="font-semibold text-green-400">{formatINR(c.total_budget)}</span>
                <span>{c.initial_tranche_pct}% / {c.reserved_tranche_pct}%</span>
                <span>{new Date(c.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#232936] text-[10px] uppercase text-[#9ca3af] bg-[#0f131a]">
                <th className="py-3 px-4">Campaign</th>
                <th className="py-3 px-3">Category & Audience</th>
                <th className="py-3 px-3">Total Budget</th>
                <th className="py-3 px-3">Tranche Split</th>
                <th className="py-3 px-3">Created</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232936] tabular-nums">
              {campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-[#181d28]">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">{c.name}</div>
                    <div className="text-[11px] text-[#9ca3af]">{c.brand}</div>
                  </td>
                  <td className="py-3.5 px-3 text-[#d1d5db]">
                    {c.category} • {c.target_audience}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-green-400">{formatINR(c.total_budget)}</td>
                  <td className="py-3.5 px-3 text-[#9ca3af]">
                    {c.initial_tranche_pct}% / {c.reserved_tranche_pct}%
                  </td>
                  <td className="py-3.5 px-3 text-[#9ca3af]">
                    {new Date(c.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => onSelectCampaign(c.id)}
                      className="px-3 py-1 rounded-lg btn-secondary text-xs"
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
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <History className="w-4 h-4 text-green-400" />
            <span>Reallocation Decisions ({proposals.length})</span>
          </div>
          {proposals.length > 0 ? (
            <div className="space-y-2.5">
              {proposals.map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-[#0c0f14] border border-[#232936] text-xs">
                  <div className="flex items-center justify-between font-semibold text-white">
                    <span>Proposal #{p.id}</span>
                    <span className="uppercase text-[10px] text-green-400">{p.status}</span>
                  </div>
                  <p className="text-[#9ca3af] mt-1">{p.summary_reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#6b7280] py-6 text-center">No reallocation proposals yet.</p>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="w-4 h-4 text-green-400" />
            <span>System Event Log</span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {activityLogs.map((al) => (
              <div key={al.id} className="p-2.5 rounded-xl bg-[#0c0f14] border border-[#232936] text-xs flex items-start justify-between gap-2">
                <span className="text-[#d1d5db]">{al.description}</span>
                <span className="text-[10px] text-[#6b7280] shrink-0 flex items-center gap-1 tabular-nums">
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
