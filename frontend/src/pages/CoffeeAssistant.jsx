import { useEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import HeroSection from '../components/chat/HeroSection.jsx';
import SuggestionCard from '../components/chat/SuggestionCard.jsx';
import WelcomeMessage from '../components/chat/WelcomeMessage.jsx';
import ConversationTurn from '../components/chat/ConversationTurn.jsx';
import { QUESTION_LIMIT } from '../hooks/useConversations.js';

const suggestions = [
  { category: '01 / Brewing', title: 'Perfect your cold brew', question: 'How do I make cold brew at home?' },
  { category: '02 / Coffee Guide', title: 'Explore caffeine content', question: 'How much caffeine is in Daily Brew cold brew?' },
  { category: '03 / Coffee Care', title: 'Keep your coffee fresh', question: 'How should I store my coffee beans?' },
  { category: '04 / Support', title: 'Help with your order', question: "My order hasn't arrived. What should I do?" },
];

export default function CoffeeAssistant() {
  const { chat } = useOutletContext();
  const { activeId, draft, setDraft, turns, busy, submit, regenerate } = chat;
  const input = useRef(null);
  const end = useRef(null);
  const lastTurn = turns.at(-1);
  const tooLong = [...draft].length > QUESTION_LIMIT;

  useEffect(() => {
    if (lastTurn) end.current?.scrollIntoView({ block: 'nearest' });
  }, [activeId, lastTurn]);

  function selectQuestion(question) {
    setDraft(question);
    input.current.focus();
  }

  function send(event) {
    event.preventDefault();
    if (!busy && !tooLong && draft.trim()) void submit();
  }

  return (
    <div className="assistant-page">
      {!turns.length ? (
        <>
          <HeroSection />
          <section aria-labelledby="suggestions-title">
            <h2 id="suggestions-title" className="eyebrow mb-3 text-coffee">Find your perfect brew</h2>
            <div className="suggestions-grid">
              {suggestions.map((suggestion) => <SuggestionCard key={suggestion.title} {...suggestion} onChoose={selectQuestion} />)}
            </div>
          </section>
          <WelcomeMessage />
        </>
      ) : (
        <ol className="conversation-thread" aria-label="Conversation">
          {turns.map((turn) => <ConversationTurn key={turn.id} turn={turn} busy={busy} onRegenerate={regenerate} />)}
        </ol>
      )}
      <form className="chat-composer" onSubmit={send}>
        <div className="composer-control">
          <label htmlFor="question-draft" className="sr-only">Your question</label>
          <textarea id="question-draft" ref={input} rows={1} value={draft} onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
            }}
            placeholder="Ask anything about coffee..." aria-invalid={tooLong}
            aria-describedby={tooLong ? 'composer-limit' : undefined} />
          <button type="submit" disabled={busy || tooLong || !draft.trim()} aria-label="Send question" className="composer-send">
            <ArrowUp size={20} aria-hidden="true" />
          </button>
        </div>
        {tooLong && <p id="composer-limit" className="composer-note text-error" role="alert">Please shorten your question to {QUESTION_LIMIT} characters or fewer.</p>}
      </form>
      <div ref={end} className="scroll-anchor" aria-hidden="true" />
    </div>
  );
}
