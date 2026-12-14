import { useRef } from 'react';
import Header from '../components/layout/Header.jsx';
import MobileSidebar from '../components/layout/MobileSidebar.jsx';

export default function PortalLayout({ title, menuTitle, sidebar, headerActions, footer, children }) {
  const menu = useRef(null);

  return (
    <div className="app-shell">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:bg-vanilla focus:px-4 focus:py-2">Skip to content</a>
      <div className="desktop-sidebar">{sidebar}</div>
      <MobileSidebar ref={menu} title={menuTitle}>{sidebar}</MobileSidebar>
      <div className="workspace">
        <Header title={title} onOpenMenu={() => menu.current?.showModal()}>{headerActions}</Header>
        <div className="workspace-scroll">
          <main id="main-content" tabIndex={-1} className="workspace-content">
            {children}
          </main>
          {footer}
        </div>
      </div>
    </div>
  );
}
