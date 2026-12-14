import { Outlet, useLocation } from 'react-router-dom';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import AdminSidebar from '../components/admin/AdminSidebar.jsx';
import PortalLayout from './PortalLayout.jsx';
import { PlaygroundProvider } from '../context/PlaygroundContext.jsx';

const titles = {
  '/admin/performance': 'Performance Lab',
  '/admin/knowledge': 'Knowledge Library',
  '/admin/chatbot-testing': 'Chatbot Playground',
  '/admin/orders': 'Order Management',
  '/admin/tickets': 'Support Studio',
  '/admin/alerts': 'Attention Center',
};

export default function AdminLayout() {
  const { pathname } = useLocation();
  return (
    <PortalLayout title={titles[pathname.replace(/\/+$/, '')] ?? 'Admin Studio'} menuTitle="Admin Studio menu"
      sidebar={<AdminSidebar />} headerActions={<AdminHeader />}>
      <PlaygroundProvider><Outlet /></PlaygroundProvider>
    </PortalLayout>
  );
}
