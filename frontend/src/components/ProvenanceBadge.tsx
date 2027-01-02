import React from 'react';

export type ProvenanceKind = 'actual' | 'ml' | 'simulated';

const STYLES: Record<ProvenanceKind, { label: string; cls: string }> = {
  actual: {
    label: 'Verified Data',
    cls: 'bg-[#159A8C]/12 text-[#0F766B] border-[#159A8C]/30',
  },
  ml: {
    label: 'ML Forecast',
    cls: 'bg-[#172B4D]/8 text-[#172B4D] border-[#172B4D]/20',
  },
  simulated: {
    label: 'Estimated',
    cls: 'bg-[#E7B85B]/20 text-[#8A6112] border-[#E7B85B]/45',
  },
};

export const ProvenanceBadge: React.FC<{ kind: ProvenanceKind; text?: string }> = ({
  kind,
  text,
}) => {
  const s = STYLES[kind];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide border ${s.cls}`}
    >
      {text || s.label}
    </span>
  );
};
