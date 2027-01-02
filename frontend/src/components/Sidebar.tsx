import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Users,
  Cpu,
  PieChart,
  Activity,
  GitBranch,
  History,
  ShieldCheck,
  Home,
} from 'lucide-react';
import type { NavSection } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  onGoHome: () => void;
  flaggedCount: number;
  pendingReallocation: boolean;
}

const NAV_GROUPS: {
  group: string;
  items: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Plan & Discover',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'create', label: 'New Campaign', icon: PlusCircle },
      { id: 'creators', label: 'Creators & Fit', icon: Users },
      { id: 'agents', label: 'AI Insights', icon: Cpu },
    ],
  },
  {
    group: 'Invest & Reallocate',
    items: [
      { id: 'budget', label: 'Budget Tranches', icon: PieChart },
      { id: 'performance', label: 'Test Results', icon: Activity },
      { id: 'reallocation', label: 'Adaptive Reallocation', icon: GitBranch },
    ],
  },
  {
    group: 'Governance',
    items: [{ id: 'history', label: 'Campaign History', icon: History }],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  onGoHome,
  flaggedCount,
  pendingReallocation,
}) => {
  return (
    <aside className="w-60 shrink-0 bg-white text-[#0F172A] flex flex-col justify-between border-r border-[#E2E8F0]">
      <div>
        <button
          onClick={onGoHome}
          className="w-full px-5 py-4 border-b border-[#E2E8F0] flex items-center gap-3 text-left hover:bg-[#F8FAFC] transition"
        >
          <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center shrink-0 shadow-xs">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-display font-semibold text-sm tracking-tight text-[#0F172A]">
              TrancheWise
            </div>
            <div className="text-[10px] text-[#64748B] font-medium">
              Capital Intelligence
            </div>
          </div>
        </button>

        <nav className="p-3 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                {g.group}
              </div>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition border ${
                        active
                          ? 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${active ? 'text-[#4F46E5]' : 'text-[#94A3B8]'}`} />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'creators' && flaggedCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                          {flaggedCount}
                        </span>
                      )}
                      {item.id === 'reallocation' && pendingReallocation && (
                        <span className="w-2 h-2 rounded-full bg-[#D97706]" title="Proposal awaiting approval" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-[#E2E8F0] space-y-2">
        <button
          onClick={onGoHome}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition"
        >
          <Home className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span>Back to Home</span>
        </button>
      </div>
    </aside>
  );
};
