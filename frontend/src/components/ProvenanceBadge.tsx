import React from 'react';

export type ProvenanceKind = 'actual' | 'ml' | 'simulated';

const STYLES: Record<ProvenanceKind, { label: string; cls: string }> = {
  actual: {
    label: 'ACTUAL DATA',
    cls: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30',
  },
  ml: {
    label: 'ML FORECAST',
    cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  simulated: {
    label: 'SIMULATED',
    cls: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
  },
};

export const ProvenanceBadge: React.FC<{ kind: ProvenanceKind; text?: string }> = ({
  kind,
  text,
}) => {
  const s = STYLES[kind];
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wider uppercase border ${s.cls}`}
    >
      {text || s.label}
    </span>
  );
};
