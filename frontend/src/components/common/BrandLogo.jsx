import { Link } from 'react-router-dom';

export default function BrandLogo() {
  return (
    <Link to="/" className="brand-lockup" aria-label="Daily Brew, Coffee Assistant">
      <div className="flex items-center gap-2.5">
        <img src="/brew-buddy.svg" width="31" height="31" alt="" />
        <span className="eyebrow text-caramel">Daily Brew</span>
      </div>
      <span className="mt-2 block font-display text-[2rem] leading-none tracking-tight text-vanilla">Brew Buddy<span className="text-caramel">.</span></span>
      <span className="mt-2 block text-xs text-sidebar-muted">Your personal coffee companion</span>
    </Link>
  );
}
