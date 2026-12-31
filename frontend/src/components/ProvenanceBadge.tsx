import React from 'react';

export type ProvenanceKind = 'actual' | 'ml' | 'simulated';

const STYLES: Record<ProvenanceKind, { label: string; cls: string }> = {
  actual: {
    label: 'Actual',
    cls: 'bg-green-500/10 text-green-400 border-green-500/25',
  },
  ml: {
    label: 'ML Forecast',
    cls: 'bg-slate-800 text-slate-300 border-[#2b3242]',
  },
  simulated: {
    label: 'Simulated',
    cls: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  },
};

export const ProvenanceBadge: React.FC<{ kind: ProvenanceKind; text?: string }> = ({
  kind,
  text,
}) => {
  const s = STYLES[kind];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium tracking-wide border ${s.cls}`}
    >
      {text || s.label}
    </span>
  );
};
