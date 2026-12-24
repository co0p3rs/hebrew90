import { useId } from 'react';

export function LogoMark({ size = 36 }: { size?: number }) {
  const gid = `h90g-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3dd87b" />
          <stop offset="1" stopColor="#0c9b48" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gid})`} />
      <path
        d="M17 44 L17 20 M17 32 L33 32 M33 20 L33 44"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="46" cy="24" r="5" fill="none" stroke="#fff" strokeWidth="4" />
      <path d="M51 24 C51 34 47 42 41 45" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight">
        Hebrew<span className="text-brand-600 dark:text-brand-400">90</span>
      </span>
    </span>
  );
}
