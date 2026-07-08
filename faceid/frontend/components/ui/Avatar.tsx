'use client';
import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface AvatarProps {
  userId: number | string;
  name: string;
  /** Tailwind size classes, e.g. "h-14 w-14". */
  className?: string;
  /** Corner rounding. Defaults to rounded-2xl. */
  rounded?: string;
  /** Online status dot. */
  status?: 'active' | 'offline' | null;
}

/**
 * Avatar that shows the employee photo from the `faces` bucket and falls back
 * to initials. When the photo loads successfully the initials are hidden so the
 * letter never bleeds through the image.
 */
export function Avatar({ userId, name, className = 'h-14 w-14', rounded = 'rounded-2xl', status = null }: AvatarProps) {
  const src = `${process.env.NEXT_PUBLIC_SUPABASE_URL || ''}/storage/v1/object/public/faces/${userId}.jpg`;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  // Reset state when the user changes
  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [userId]);

  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

  return (
    <div className={cn('relative flex-shrink-0', className)}>
      <div
        className={cn(
          'h-full w-full overflow-hidden ring-2 ring-white dark:ring-slate-800 shadow-sm flex items-center justify-center',
          'bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-bold',
          rounded
        )}
      >
        {/* Initials only render until the photo is confirmed loaded */}
        {(!loaded || failed) && <span className="select-none">{initials}</span>}
        {!failed && (
          <img
            src={src}
            alt={name}
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-200',
              rounded,
              loaded ? 'opacity-100' : 'opacity-0'
            )}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      {status && (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-slate-900',
            status === 'active' ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
          )}
        />
      )}
    </div>
  );
}
