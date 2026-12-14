import { Menu } from 'lucide-react';

export default function Header({ title, onOpenMenu, children }) {
  return (
    <header className="workspace-header">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" className="mobile-menu-button" aria-label="Open workspace menu" aria-haspopup="dialog"
          aria-controls="mobile-sidebar" onClick={onOpenMenu}>
          <Menu size={22} aria-hidden="true" />
        </button>
        <span className="truncate font-semibold">{title}</span>
      </div>
      {children && <div className="flex shrink-0 items-center gap-3 sm:gap-5">{children}</div>}
    </header>
  );
}
