import { useState } from 'react';
import { sanitizeHref } from '../lib/utils';

interface AppIconProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  cropScale?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AppIconProps['size']>, string> = {
  sm: 'h-10 w-10 rounded-xl text-xs',
  md: 'h-14 w-14 rounded-2xl text-sm',
  lg: 'h-20 w-20 rounded-2xl text-lg',
  xl: 'h-24 w-24 rounded-3xl text-xl',
};

export function AppIcon({ name, src, size = 'md', cropScale = false }: AppIconProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeHref(src);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-[#E9B84C]/30 bg-gradient-to-br from-[#071426] to-[#183052] font-bold tracking-tight text-[#E9B84C] ${SIZE_CLASSES[size]}`}
        aria-label={`${name} icon`}
      >
        {initials || 'BM'}
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 overflow-hidden bg-[#071426] ring-1 ring-black/10 dark:ring-white/10 ${SIZE_CLASSES[size]}`}
    >
      <img
        src={safeSrc}
        alt={`${name} application icon`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${cropScale ? 'scale-[1.24]' : 'scale-[1.03]'}`}
      />
    </div>
  );
}
