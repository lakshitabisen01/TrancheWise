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
} from 'lucide-react';
import type { NavSection } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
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
      { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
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
  flaggedCount,
  pendingReallocation,
}) => {
  return (
    <aside className="w-64 shrink-0 border-r border-white/[0.07] theme-sidebar backdrop-blur-2xl flex flex-col justify-between">
      <div>
        <div className="px-5 py-5 border-b border-white/[0.07] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl theme-btn-primary flex items-center justify-center shadow-lg ring-1 ring-white/15">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-display font-semibold text-base tracking-tight text-white">
              TrancheWise
            </div>
            <div className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: 'var(--accent-primary)' }}>
              Capital Intelligence
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {g.group}
              </div>
              <div className="space-y-1">
                {g.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                        active
                          ? 'bg-gradient-to-r from-purple-600/25 via-indigo-600/15 to-cyan-500/10 text-white border border-purple-400/35 shadow-sm'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'creators' && flaggedCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {flaggedCount}
                        </span>
                      )}
                      {item.id === 'reallocation' && pendingReallocation && (
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="p-3.5 m-3 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2">
        <div className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">
          Data Provenance Key
        </div>
        <div className="flex flex-wrap gap-1.5 text-[9px] font-semibold">
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-300 border border-emerald-500/25">
            ACTUAL
          </span>
          <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/25">
            ML FORECAST
          </span>
          <span className="px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-300 border border-amber-500/25">
            SIMULATED
          </span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Estimates include uncertainty bounds and never imply guaranteed outcomes.
        </p>
      </div>
    </aside>
  );
};
