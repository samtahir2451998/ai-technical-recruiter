import { Link } from 'react-router';

export function Logo({ tagline, to = '/', compact = false }: { tagline?: string; to?: string; compact?: boolean }) {
  return (
    <Link to={to} className={compact ? 'flex items-center gap-2.5' : 'flex items-center gap-3'}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-aqua font-display text-xs font-bold text-white">
        TR
      </span>
      <span className="leading-tight">
        {/* Placeholder product name until D19 is decided. */}
        <span className={compact ? 'block whitespace-nowrap text-sm font-semibold' : 'block font-display text-[15px] font-bold'}>Technical Recruiter</span>
        {tagline && <span className={compact ? 'block whitespace-nowrap text-xs text-indigo-300' : 'block text-xs opacity-70'}>{tagline}</span>}
      </span>
    </Link>
  );
}
