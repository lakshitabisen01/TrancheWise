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
        <h1 className="font-display text-2xl font-semibold text-[#1C2420]">Campaign History</h1>
        <p className="text-sm text-[#5C645E] mt-0.5">
          Audit trail of created campaigns, reallocation decisions, and workspace events.
        </p>
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DED8CC] text-sm font-semibold text-[#1C2420]">
          All Campaigns ({campaigns.length})
        </div>
        <div className="sm:hidden divide-y divide-[#DED8CC]">
          {campaigns.map((c) => (
            <div key={c.id} className="p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[#1C2420] truncate">{c.name}</div>
                  <div className="text-[11px] text-[#5C645E] truncate">{c.brand}</div>
                </div>
                <button
                  onClick={() => onSelectCampaign(c.id)}
                  className="px-3 py-1.5 rounded-lg btn-secondary text-xs shrink-0"
                >
                  Open
                </button>
              </div>
              <div className="text-[11px] text-[#5C645E]">
                {c.category} • {c.target_audience}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5C645E]">
                <span className="font-semibold text-[#1E4D3B]">{formatINR(c.total_budget)}</span>
                <span>{c.initial_tranche_pct}% / {c.reserved_tranche_pct}%</span>
                <span>{new Date(c.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DED8CC] text-[10px] uppercase text-[#5C645E] bg-[#F6F3EC]">
                <th className="py-3 px-4">Campaign</th>
                <th className="py-3 px-3">Category & Audience</th>
                <th className="py-3 px-3">Total Budget</th>
                <th className="py-3 px-3">Tranche Split</th>
                <th className="py-3 px-3">Created</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DED8CC] tabular-nums">
              {campaigns.map((c) => (
                <tr key={c.id} className="hover:bg-[#F6F3EC]/70">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#1C2420]">{c.name}</div>
                    <div className="text-[11px] text-[#5C645E]">{c.brand}</div>
                  </td>
                  <td className="py-3.5 px-3 text-[#5C645E]">
                    {c.category} • {c.target_audience}
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[#1E4D3B]">{formatINR(c.total_budget)}</td>
                  <td className="py-3.5 px-3 text-[#5C645E]">
                    {c.initial_tranche_pct}% / {c.reserved_tranche_pct}%
                  </td>
                  <td className="py-3.5 px-3 text-[#5C645E]">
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
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
            <History className="w-4 h-4 text-[#1E4D3B]" />
            <span>Reallocation Decisions ({proposals.length})</span>
          </div>
          {proposals.length > 0 ? (
            <div className="space-y-2.5">
              {proposals.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#1C2420]">
                    <span>Proposal #{p.id}</span>
                    <span className="uppercase text-[10px] text-[#1E4D3B]">{p.status}</span>
                  </div>
                  <p className="text-[#5C645E] mt-1 leading-relaxed">{p.summary_reason}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7D847E] py-6 text-center">No reallocation proposals yet.</p>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2420]">
            <CheckCircle2 className="w-4 h-4 text-[#1E4D3B]" />
            <span>Activity Log</span>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {activityLogs.map((al) => (
              <div key={al.id} className="p-2.5 rounded-xl bg-[#F6F3EC] border border-[#DED8CC] text-xs flex items-start justify-between gap-2">
                <span className="text-[#1C2420]">{al.description}</span>
                <span className="text-[10px] text-[#7D847E] shrink-0 flex items-center gap-1 tabular-nums">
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
