import React, { useState } from 'react';

interface CreatorAvatarProps {
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  ringClass?: string;
}

export const CreatorAvatar: React.FC<CreatorAvatarProps> = ({
  name,
  photoUrl,
  size = 'md',
  ringClass = 'ring-white/15',
}) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-[11px]'
      : size === 'lg'
      ? 'w-14 h-14 text-base'
      : 'w-10 h-10 text-xs';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');

  if (!photoUrl || failed) {
    return (
      <div
        className={`${dims} rounded-full shrink-0 flex items-center justify-center font-semibold text-white bg-gradient-to-br from-emerald-500/40 to-amber-500/40 ring-1 ${ringClass}`}
      >
        {initials || 'CR'}
      </div>
    );
  }

  return (
    <img
      src={photoUrl}
      alt={name}
      onError={() => setFailed(true)}
      className={`${dims} rounded-full object-cover shrink-0 ring-1 ${ringClass} bg-slate-900`}
      loading="lazy"
    />
  );
};
