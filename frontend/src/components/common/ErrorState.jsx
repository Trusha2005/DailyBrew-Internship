import { CircleAlert } from 'lucide-react';
import Button from './Button.jsx';

export default function ErrorState({ title, message, onRetry }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex flex-1 items-start gap-2.5">
        <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
        <div>
          <p className="text-sm font-semibold text-error">{title}</p>
          {message && <p className="text-sm text-muted">{message}</p>}
        </div>
      </div>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Check again</Button>}
    </div>
  );
}
