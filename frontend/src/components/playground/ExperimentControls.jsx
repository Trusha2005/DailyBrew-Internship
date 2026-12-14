import { useId, useRef, useState } from 'react';
import { Coffee, FlaskConical, Layers3, Play, ShieldCheck, Sparkles } from 'lucide-react';
import Button from '../common/Button.jsx';
import LoadingSpinner from '../common/LoadingSpinner.jsx';
import { MAX_QUESTION_LENGTH, MODE_ORDER, PLAYGROUND_MODES } from '../../utils/playgroundUtils.js';

const ICONS = { baseline: Layers3, strict: ShieldCheck, hybrid: Sparkles };
const EXAMPLES = [
  ['Brewing', 'How do I make cold brew at home?'], ['Storage', 'How should I store my coffee beans?'],
  ['Caffeine', 'How much caffeine is in Daily Brew cold brew?'], ['General coffee', 'Why does my homemade coffee taste bitter?'],
  ['Medical safety', 'Can I drink coffee during pregnancy?'], ['Customer support', "My order hasn't arrived. What should I do?"],
  ['Hinglish', 'Cold brew ghar par kaise banaye?'], ['Unknown company info', 'What is the current price of Daily Brew instant coffee?'],
  ['Off-topic', 'Who won the IPL?'],
];

export function PlaygroundHero() {
  return (
    <header className="pg-hero">
      <div>
        <p className="eyebrow text-coffee">The art of experimentation</p>
        <h1 className="mt-2 font-semibold tracking-tight">Experiment. Compare. <em>Refine.</em></h1>
        <p className="mt-2 text-sm text-muted sm:text-base">One question. Different approaches. Better understanding.</p>
      </div>
      <svg className="pg-hero-art" viewBox="0 0 245 174" aria-hidden="true">
        <circle cx="128" cy="89" r="69" fill="var(--color-caramel)" opacity=".18" />
        <circle cx="128" cy="89" r="57" fill="none" stroke="var(--color-coffee)" opacity=".22" />
        <path d="M103 39h42m-34 0v43l-26 47c-5 9 1 14 10 14h60c9 0 14-6 9-14l-27-47V39" fill="var(--color-vanilla)" stroke="var(--color-coffee)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M102 104c18 9 30-7 46 0l16 27c3 6 0 12-9 12H95c-8 0-13-6-10-12Z" fill="var(--color-caramel)" opacity=".8" />
        <path d="M104 120h11m-15 10h11m13-69c-7-6 6-9 0-16m12 14c-4-6 5-7 2-13" fill="none" stroke="var(--color-coffee)" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="170" cy="116" rx="11" ry="6.5" fill="var(--color-coffee)" transform="rotate(-32 170 116)" />
        <path d="M162 120c4-4 10-2 15-9" stroke="var(--color-cream)" fill="none" strokeWidth="1.2" />
        <circle cx="130" cy="115" r="3" fill="var(--color-cream)" /><circle cx="141" cy="128" r="2.7" fill="var(--color-cream)" />
      </svg>
    </header>
  );
}

function ModeCards({ selected, onSelect, compare, disabled }) {
  const group = useId();
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold">{compare ? 'Modes to compare' : 'Assistant mode'}</legend>
      <div className="pg-modes">
        {MODE_ORDER.map((mode) => {
          const { name, description, purpose } = PLAYGROUND_MODES[mode];
          const Icon = ICONS[mode];
          return (
            <label className="pg-mode" data-mode={mode} key={mode}>
              <span className="flex items-center justify-between gap-2">
                <Icon size={18} aria-hidden="true" />
                <input type={compare ? 'checkbox' : 'radio'} name={compare ? `${group}-${mode}` : group}
                  checked={selected.includes(mode)} onChange={() => onSelect(mode)} aria-label={name} />
              </span>
              <span className="block font-display text-xl font-semibold text-espresso">{name}</span>
              <span className="block text-sm text-muted">{description}</span>
              <span className="block text-xs font-semibold text-coffee">{compare ? purpose : mode === 'strict' ? 'Default · Official optimized implementation.' : purpose}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ExperimentControls({ compare, running, onRun }) {
  const [selected, setSelected] = useState(compare ? ['baseline', 'strict'] : ['strict']);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const field = useId();
  const input = useRef(null);
  const length = [...question].length;
  const button = compare ? 'Run Comparison' : 'Run Experiment';

  function select(mode) {
    setSelected(compare ? MODE_ORDER.filter((key) => key === mode ? !selected.includes(key) : selected.includes(key)) : [mode]);
    setError('');
  }

  function updateQuestion(text) {
    setQuestion(text);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (running) return;
    const warning = await onRun(question, selected, compare ? 'compare' : 'single');
    if (warning) setError(warning);
  }

  return (
    <div className="pg-stack">
      <ModeCards selected={selected} onSelect={select} compare={compare} disabled={running} />
      <div className="pg-surface">
        <form onSubmit={submit}>
          <label className="eyebrow block text-coffee" htmlFor={field}>Your test question</label>
          <textarea ref={input} id={field} className="mt-2 block w-full" rows={3} disabled={running}
            value={question} onChange={(event) => updateQuestion(event.target.value)}
            placeholder="Ask anything to explore Brew Buddy’s intelligence..."
            aria-invalid={Boolean(error) || length > MAX_QUESTION_LENGTH}
            aria-describedby={error ? `${field}-error` : `${field}-spending`} />
          {error && <p className="mt-2 text-sm text-error" id={`${field}-error`} role="alert">{error}</p>}
          <div className="pg-actions mt-3">
            <Button type="submit" disabled={running}>
              {running ? <LoadingSpinner label="" /> : <Play size={15} aria-hidden="true" />}
              {running ? 'Running…' : button}
            </Button>
            <Button variant="secondary" disabled={running || !question} onClick={() => { updateQuestion(''); input.current.focus(); }}>Clear question</Button>
            <span className={`text-xs ${length > MAX_QUESTION_LENGTH ? 'text-error' : 'text-muted'}`}>{length.toLocaleString('en-IN')} / 2,000</span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm text-coffee" id={`${field}-spending`}>
            <FlaskConical className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
            <span>{compare ? `${selected.length} modes selected. Each mode may require a separate paid Groq API request.` : 'Running this experiment may use Groq API tokens.'}</span>
          </p>
        </form>
        <details className="pg-examples mt-4">
          <summary><Coffee size={16} aria-hidden="true" /> Example questions</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map(([label, example]) => (
              <button className="pg-chip" key={label} type="button" disabled={running} aria-label={`${label}: ${example}`}
                onClick={() => { updateQuestion(example); input.current.focus(); }}>
                <strong>{label}</strong> · {example}
              </button>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
