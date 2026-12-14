import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { sendQuestion } from '../services/chatService.js';
import { checkExperiment, cleanTestText, runSelectedModes } from '../utils/playgroundUtils.js';

const PlaygroundContext = createContext(null);

export function PlaygroundProvider({ children }) {
  const [experiments, setExperiments] = useState([]);
  const [running, setRunning] = useState(false);
  const active = useRef(null);
  const sequence = useRef(0);
  const cancel = useCallback(() => active.current?.abort(), []);
  useEffect(() => cancel, [cancel]);

  async function run(question, modes, kind) {
    const warning = checkExperiment(question, modes, kind);
    if (warning || active.current) return warning;
    const controller = new AbortController();
    active.current = controller;
    const id = `EXP-${String(++sequence.current).padStart(3, '0')}`;
    const trimmed = question.trim();
    setRunning(true);
    setExperiments((current) => [{
      id, kind, question: cleanTestText(trimmed), modes: [...modes],
      timestamp: new Date().toISOString(), results: [], currentMode: null, finished: false,
    }, ...current]);
    const update = (change) => setExperiments((current) => current.map((item) => item.id === id ? change(item) : item));
    try {
      await runSelectedModes({
        question: trimmed, modes, signal: controller.signal, request: sendQuestion,
        started: (mode) => update((item) => ({ ...item, currentMode: mode })),
        completed: (result) => update((item) => ({
          ...item, question: result.question ?? item.question, results: [...item.results, result],
        })),
      });
    } finally {
      active.current = null;
      setRunning(false);
      update((item) => ({ ...item, currentMode: null, finished: true }));
    }
    return '';
  }

  function clear() {
    if (!active.current) setExperiments([]);
  }

  return <PlaygroundContext.Provider value={{ experiments, running, run, clear, cancel }}>{children}</PlaygroundContext.Provider>;
}

export function usePlayground() {
  return useContext(PlaygroundContext);
}
