import React, { useState } from 'react';
import { youtubeThumbnailUrl } from '../api';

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
  ringClass = 'ring-[#E2DDD2]',
}) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-[11px]'
      : size === 'lg'
      ? 'w-12 h-12 text-sm'
      : 'w-10 h-10 text-xs';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');

  const resolvedUrl = youtubeThumbnailUrl(photoUrl);

  if (!resolvedUrl || failed) {
    return (
      <div
        className={`${dims} rounded-full shrink-0 flex items-center justify-center font-semibold text-[#159A8C] bg-[#159A8C]/12 ring-1 ${ringClass}`}
      >
        {initials || 'CR'}
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} rounded-full object-cover shrink-0 ring-1 ${ringClass} bg-[#F7F5F0]`}
      loading="lazy"
    />
  );
};
