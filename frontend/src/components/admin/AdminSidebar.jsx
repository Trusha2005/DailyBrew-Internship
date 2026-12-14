import { BellRing, BookOpen, ChartNoAxesCombined, FlaskConical, MessagesSquare, PackageSearch, Shield } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import AdminProfile from './AdminProfile.jsx';

const management = [
  { route: '/admin/performance', label: 'Performance Lab', Icon: ChartNoAxesCombined },
  { route: '/admin/knowledge', label: 'Knowledge Library', Icon: BookOpen },
  { route: '/admin/chatbot-testing', label: 'Chatbot Playground', Icon: FlaskConical },
];

export default function AdminSidebar() {
  return (
    <div className="sidebar">
      <div className="brand-lockup">
        <p className="eyebrow flex items-center gap-2 text-caramel"><Shield size={16} aria-hidden="true" /> Daily Brew</p>
        <p className="mt-2 font-display text-[2rem] leading-none text-vanilla">Admin Studio<span className="text-caramel">.</span></p>
        <p className="mt-2 text-xs text-sidebar-muted">Internal management workspace.</p>
      </div>
      <nav aria-label="AI management" className="sidebar-nav">
        <p className="eyebrow mb-2 text-sidebar-muted">AI management</p>
        {management.map(({ route, label, Icon }) => (
          <NavLink key={route} to={route} end className="workspace-link"><Icon size={17} aria-hidden="true" />{label}</NavLink>
        ))}
      </nav>
      <nav aria-labelledby="support-studio-label" className="sidebar-nav">
        <h2 id="support-studio-label" className="eyebrow mb-2 text-sidebar-muted">Customer support</h2>
        <NavLink to="/admin/orders" end className="workspace-link"><PackageSearch size={17} aria-hidden="true" />Order Management</NavLink>
        <NavLink to="/admin/tickets" end className="workspace-link"><MessagesSquare size={17} aria-hidden="true" />Support Tickets</NavLink>
        <NavLink to="/admin/alerts" end className="workspace-link"><BellRing size={17} aria-hidden="true" />Alerts &amp; Flags</NavLink>
      </nav>
      <AdminProfile />
    </div>
  );
}
