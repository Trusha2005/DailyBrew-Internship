import { Outlet, useNavigate } from 'react-router-dom';
import CustomerSidebar from '../components/customer/CustomerSidebar.jsx';
import Footer from '../components/layout/Footer.jsx';
import PortalLayout from './PortalLayout.jsx';

export default function CustomerLayout({ chat }) {
  const navigate = useNavigate();
  return (
    <PortalLayout title="Coffee Assistant" menuTitle="Brew Buddy menu" footer={<Footer />}
      sidebar={<CustomerSidebar
        activeId={chat.activeId}
        history={chat.conversations.flatMap(({ id, turns }) => turns.length ? [{ id, title: turns[0].question }] : [])}
        onNewConversation={() => { chat.newConversation(); navigate('/'); }}
        onSelectConversation={(id) => { chat.selectConversation(id); navigate('/'); }}
        onDeleteConversation={chat.deleteConversation} onClearHistory={chat.clearHistory}
      />}>
      <Outlet context={{ chat }} />
    </PortalLayout>
  );
}
