import { useState } from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import LoadingSpinner from '../common/LoadingSpinner.jsx';

export default function ConversationTurn({ turn, busy, onRegenerate }) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyReply() {
    try {
      await navigator.clipboard.writeText(turn.answer);
      setCopyStatus('Answer copied.');
    } catch {
      setCopyStatus('Could not copy the answer.');
    }
  }

  return (
    <li className="conversation-turn">
      <p className="customer-message"><span className="sr-only">You: </span>{turn.question}</p>
      <div className="welcome-message">
        <img src="/brew-buddy.svg" width="36" height="36" alt="" className="shrink-0" />
        <div className="welcome-bubble">
          <p className="text-sm font-semibold">Brew Buddy</p>
          {turn.answer && <p className="chat-answer">{turn.answer}</p>}
          {turn.pending && <p role="status" className="mt-1 flex items-center gap-2 text-sm text-muted"><LoadingSpinner label="" />Preparing your answer…</p>}
          {turn.error && <p role="alert" className="mt-1 text-sm text-error">{turn.error}</p>}
          <div className="chat-actions">
            {turn.answer && <button type="button" onClick={copyReply}><Copy size={14} aria-hidden="true" /> Copy answer</button>}
            {!turn.pending && (
              <button type="button" disabled={busy} onClick={() => { setCopyStatus(''); onRegenerate(turn); }}>
                <RotateCcw size={14} aria-hidden="true" /> {turn.answer ? 'Regenerate' : 'Try again'}
              </button>
            )}
          </div>
          <span role="status" className="text-xs text-muted">{copyStatus}</span>
        </div>
      </div>
    </li>
  );
}
