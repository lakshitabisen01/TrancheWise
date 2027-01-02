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
        <h1 className="font-display text-2xl font-semibold text-[#172B4D]">Campaign History</h1>
        <p className="text-sm text-[#4A5B78] mt-0.5">
          Audit trail of created campaigns, reallocation decisions, and workspace events.
        </p>
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2DDD2] text-sm font-semibold text-[#172B4D]">
          All Campaigns ({campaigns.length})
        </div>
        <div className="sm:hidden divide-y divide-[#E2DDD2]">
          {campaigns.map((c) => (
            <div key={c.id} className="p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[#172B4D] truncate">{c.name}</div>
                  <div className="text-[11px] text-[#4A5B78] truncate">{c.brand}</div>
                </div>
                <button
                  onClick={() => onSelectCampaign(c.id)}
                  className="px-3 py-1.5 rounded-lg btn-secondary text-xs shrink-0"
                >
                  Open
                </button>
              </div>
              <div className="text-[11px] text-[#4A5B78]">
                {c.category} • {c.target_audience}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#4A5B78]">
                <span className="font-semibold text-[#159A8C]">{formatINR(c.total_budget)}</span>
                <span>{c.initial_tranche_pct}% / {c.reserved_tranche_pct}%</span>
                <span>{new Date(c.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD2] text-[10px] uppercase text-[#4A5B78] bg-[#F7F5F0]">
                <th className="py-3 px-4">Campaign</th>
                <th className="py-3 px-3">Category & Audience</th>
                <th className="py-3 px-3">Total Budget</th>
                <th className="py-3 px-3">Tranche Split</th>
                <th className="py-3 px-3">Created</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD2] tabular-nums">
              {campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-[#F7F5F0]/70">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#172B4D]">{c.name}</div>
                    <div className="text-[11px] text-[#4A5B78]">{c.brand}</div>
                  </td>
                  <td className="py-3.5 px-3 text-[#4A5B78]">
                    {c.category} • {c.target_audience}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[#159A8C]">{formatINR(c.total_budget)}</td>
                  <td className="py-3.5 px-3 text-[#4A5B78]">
                    {c.initial_tranche_pct}% / {c.reserved_tranche_pct}%
                  </td>
                  <td className="py-3.5 px-3 text-[#4A5B78]">
                    {new Date(c.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => onSelectCampaign(c.id)}
                      className="px-3 py-1 rounded-lg btn-secondary text-xs"
                    >
                      Open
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
          <div className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
            <History className="w-4 h-4 text-[#159A8C]" />
            <span>Reallocation Decisions ({proposals.length})</span>
          </div>
          {proposals.length > 0 ? (
            <div className="space-y-2.5">
              {proposals.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#172B4D]">
                    <span>Proposal #{p.id}</span>
                    <span className="uppercase text-[10px] text-[#159A8C]">{p.status}</span>
                  </div>
                  <p className="text-[#4A5B78] mt-1 leading-relaxed">{p.summary_reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#76859E] py-6 text-center">No reallocation proposals yet.</p>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#172B4D]">
            <CheckCircle2 className="w-4 h-4 text-[#159A8C]" />
            <span>Activity Log</span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {activityLogs.map((al) => (
              <div key={al.id} className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E2DDD2] text-xs flex items-start justify-between gap-2">
                <span className="text-[#172B4D]">{al.description}</span>
                <span className="text-[10px] text-[#76859E] shrink-0 flex items-center gap-1 tabular-nums">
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
