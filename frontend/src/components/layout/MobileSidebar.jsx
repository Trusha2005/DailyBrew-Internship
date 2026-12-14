import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

export default function MobileSidebar({ ref, title, children }) {
  const location = useLocation();

  useEffect(() => {
    if (ref.current?.open) ref.current.close();
  }, [location, ref]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    function dismissOnDesktop(event) {
      if (event.matches) ref.current?.close();
    }
    desktop.addEventListener('change', dismissOnDesktop);
    return () => desktop.removeEventListener('change', dismissOnDesktop);
  }, [ref]);

  return (
    <dialog id="mobile-sidebar" ref={ref} aria-label={title} className="mobile-sidebar"
      onClick={(event) => { if (event.target === event.currentTarget) ref.current.close(); }}
    >
      <div className="mobile-panel">
        <button type="button" autoFocus className="drawer-close" aria-label="Close menu" onClick={() => ref.current.close()}>
          <X size={20} aria-hidden="true" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
