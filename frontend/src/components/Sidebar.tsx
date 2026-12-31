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
    group: 'Intelligence',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'create', label: 'Create Campaign', icon: PlusCircle },
      { id: 'creators', label: 'Creator Intelligence', icon: Users },
      { id: 'agents', label: 'AI Agent Centre', icon: Cpu },
    ],
  },
  {
    group: 'Capital & Execution',
    items: [
      { id: 'budget', label: 'Budget Allocation', icon: PieChart },
      { id: 'performance', label: 'Performance Tracking', icon: Activity },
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
    <aside className="w-60 shrink-0 border-r border-[#232936] bg-[#0a0d12] flex flex-col justify-between">
      <div>
        <button
          onClick={onGoHome}
          className="w-full px-5 py-4 border-b border-[#232936] flex items-center gap-3 text-left hover:bg-[#131720] transition"
        >
          <div className="w-8 h-8 rounded-lg bg-green-500/15 border border-green-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-green-400" />
          </div>
          <div>
            <div className="font-display font-semibold text-sm tracking-tight text-white">
              TrancheWise
            </div>
            <div className="text-[10px] text-[#9ca3af] font-medium">
              Capital Intelligence
            </div>
          </div>
        </button>

        <nav className="p-3 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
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
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition ${
                        active
                          ? 'bg-green-500/12 text-green-400 border border-green-500/25'
                          : 'text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-[#131720] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${active ? 'text-green-400' : 'text-[#6b7280]'}`} />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'creators' && flaggedCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/25">
                          {flaggedCount}
                        </span>
                      )}
                      {item.id === 'reallocation' && pendingReallocation && (
                        <span className="w-2 h-2 rounded-full bg-green-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-[#232936] space-y-2">
        <button
          onClick={onGoHome}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#9ca3af] hover:text-white hover:bg-[#131720] transition"
        >
          <Home className="w-3.5 h-3.5 text-[#6b7280]" />
          <span>Back to Home</span>
        </button>
      </div>
    </aside>
  );
};
