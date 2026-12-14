import { Coffee, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo.jsx';

export default function CustomerSidebar({
  activeId, history, onNewConversation, onSelectConversation, onDeleteConversation, onClearHistory,
}) {
  return (
    <div className="sidebar">
      <BrandLogo />
      <button type="button" onClick={onNewConversation} className="new-conversation">
        <Plus size={17} aria-hidden="true" /> New conversation
      </button>
      <nav aria-label="Workspace" className="sidebar-nav">
        <p className="eyebrow mb-2 text-sidebar-muted">Workspace</p>
        <NavLink to="/" end className="workspace-link">
          <Coffee size={17} strokeWidth={1.8} aria-hidden="true" /> Coffee Assistant
        </NavLink>
      </nav>
      {history.length > 0 && (
        <nav aria-label="Conversation history">
          <p className="eyebrow mb-2 text-sidebar-muted">Conversations</p>
          {history.map(({ id, title }) => (
            <div key={id} className="history-row">
              <button type="button" className="workspace-link history-link"
                title={title} aria-current={id === activeId ? 'true' : undefined} onClick={() => onSelectConversation(id)}>
                <MessageCircle size={15} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{title}</span>
              </button>
              <button type="button" className="history-delete" aria-label={`Delete conversation: ${title}`}
                onClick={() => { if (window.confirm('Delete this conversation?')) onDeleteConversation(id); }}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
          <button type="button" className="history-clear"
            onClick={() => { if (window.confirm('Clear all conversation history in this tab?')) onClearHistory(); }}>
            Clear history
          </button>
        </nav>
      )}
      <div className="engine-card">
        <p className="eyebrow flex items-center gap-2 text-caramel"><Coffee size={14} aria-hidden="true" /> A better brew</p>
        <p className="mt-2 text-sm font-medium text-vanilla">Good coffee.</p>
        <p className="text-xs text-sidebar-muted">Even better conversations.</p>
      </div>
      <p className="sidebar-footer"><Coffee size={15} aria-hidden="true" /> Made for coffee lovers.</p>
    </div>
  );
}
