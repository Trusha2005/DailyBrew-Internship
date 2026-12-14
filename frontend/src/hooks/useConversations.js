import { useRef, useState } from 'react';
import { ApiError } from '../services/api.js';
import { sendCustomerQuestion } from '../services/chatService.js';

export const QUESTION_LIMIT = 2000;
const emptyConversation = (id) => ({ id, draft: '', turns: [] });

export default function useConversations() {
  const [conversations, setConversations] = useState(() => [emptyConversation('first')]);
  const [activeId, setActiveId] = useState('first');
  const [busy, setBusy] = useState(false);
  const requestInFlight = useRef(false);
  const active = conversations.find(({ id }) => id === activeId);

  function updateConversation(id, update) {
    setConversations((items) => items.map((item) => item.id === id ? update(item) : item));
  }

  function updateTurn(id, turnId, update) {
    updateConversation(id, (item) => ({
      ...item, turns: item.turns.map((turn) => turn.id === turnId ? update(turn) : turn),
    }));
  }

  function setDraft(draft) {
    updateConversation(activeId, (item) => ({ ...item, draft }));
  }

  function newConversation() {
    if (!active.turns.length && !active.draft) return;
    const next = emptyConversation(crypto.randomUUID());
    setConversations((items) => [next, ...items]);
    setActiveId(next.id);
  }

  function deleteConversation(id) {
    const remaining = conversations.filter((item) => item.id !== id);
    const next = remaining.length ? remaining : [emptyConversation(crypto.randomUUID())];
    setConversations(next);
    if (activeId === id) {
      // Empty drafts are hidden from history. Prefer a conversation the user can already see.
      setActiveId((next.find((item) => item.turns.length) ?? next[0]).id);
    }
  }

  function clearHistory() {
    const next = emptyConversation(crypto.randomUUID());
    setConversations([next]);
    setActiveId(next.id);
  }

  async function requestReply(conversationId, turn) {
    requestInFlight.current = true;
    setBusy(true);
    try {
      const response = await sendCustomerQuestion(turn.question);
      if (typeof response?.answer !== 'string' || !response.answer.trim()) {
        throw new ApiError('Brew Buddy did not return an answer. You can try again.');
      }
      updateTurn(conversationId, turn.id, (previous) => ({
        ...previous, answer: response.answer, pending: false, error: null,
      }));
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Brew Buddy could not answer. You can try again.';
      updateTurn(conversationId, turn.id, (previous) => ({
        ...previous, pending: false, error: message,
      }));
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  function submit() {
    const question = active.draft.trim();
    if (requestInFlight.current || !question || [...active.draft].length > QUESTION_LIMIT) return;
    const turn = { id: crypto.randomUUID(), question, answer: null, pending: true, error: null };
    updateConversation(activeId, (item) => ({ ...item, draft: '', turns: [...item.turns, turn] }));
    return requestReply(activeId, turn);
  }

  function regenerate(turn) {
    if (requestInFlight.current) return;
    updateTurn(activeId, turn.id, (previous) => ({ ...previous, pending: true, error: null }));
    return requestReply(activeId, turn);
  }

  return {
    activeId, conversations, draft: active.draft, turns: active.turns, busy,
    setDraft, newConversation, selectConversation: setActiveId, deleteConversation, clearHistory, submit, regenerate,
  };
}
