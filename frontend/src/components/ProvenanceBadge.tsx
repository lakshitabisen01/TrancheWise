import React from 'react';

export type ProvenanceKind = 'actual' | 'ml' | 'simulated';

const STYLES: Record<ProvenanceKind, { label: string; cls: string }> = {
  actual: {
    label: 'Verified Data',
    cls: 'bg-[#DDE7E1] text-[#1E4D3B] border-[#B6CEC0]',
  },
  ml: {
    label: 'ML Forecast',
    cls: 'bg-[#ECE7DD] text-[#1C2420] border-[#CFC8BA]',
  },
  simulated: {
    label: 'Estimated',
    cls: 'bg-[#C98A2B]/15 text-[#8B5A12] border-[#C98A2B]/40',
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
