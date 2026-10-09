import { Link } from 'react-router';

export function Logo({ tagline, to = '/' }: { tagline?: string; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-aqua font-display text-xs font-bold text-white">
        TR
      </span>
      <span className="leading-tight">
        {/* Placeholder product name until D19 is decided. */}
        <span className="block font-display text-[15px] font-bold">Technical Recruiter</span>
        {tagline && <span className="block text-xs opacity-70">{tagline}</span>}
      </span>
    </Link>
  );
}
