import { ShieldCheck } from 'lucide-react';

export default function AdminHeader() {
  return (
    <span className="header-mode">
      <ShieldCheck size={16} aria-hidden="true" />
      <span className="hidden sm:inline">Admin Studio</span>
    </span>
  );
}
