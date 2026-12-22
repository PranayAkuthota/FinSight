import React from 'react';

export function BrandMark({ className = 'w-7 h-7' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect width="28" height="28" rx="7" className="fill-zinc-900 dark:fill-zinc-100" />
      <path
        d="M8.5 18.5V13.5M14 18.5V9.5M19.5 18.5V12"
        className="stroke-white dark:stroke-zinc-950"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="19.5" cy="8.75" r="1.4" className="fill-emerald-400 dark:fill-emerald-600" />
    </svg>
  );
}

export function MerchantAvatar({ name = '', size = 'sm' }) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? '·'
      : parts.length === 1
        ? parts[0].slice(0, 2).toUpperCase()
        : `${parts[0][0]}${parts[1][0]}`.toUpperCase();

  const dim = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-8 h-8 text-[11px]';
  return (
    <span
      className={`${dim} rounded-md bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200/70 dark:border-zinc-700/70 text-zinc-600 dark:text-zinc-300 font-semibold font-mono inline-flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </span>
  );
}
