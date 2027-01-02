import React from 'react';

export type ProvenanceKind = 'actual' | 'ml' | 'simulated';

const STYLES: Record<ProvenanceKind, { label: string; cls: string }> = {
  actual: {
    label: 'Verified Data',
    cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  },
  ml: {
    label: 'ML Forecast',
    cls: 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]',
  },
  simulated: {
    label: 'Estimated',
    cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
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
