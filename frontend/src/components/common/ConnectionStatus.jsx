import { useEffect, useState } from 'react';
import { getHealth } from '../../services/api.js';

export default function ConnectionStatus() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal })
      .then((health) => {
        if (!controller.signal.aborted) setStatus(health?.status === 'ok' ? 'connected' : 'unavailable');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('unavailable');
      });
    return () => controller.abort();
  }, []);

  const label = { checking: 'Checking backend', connected: 'Backend connected', unavailable: 'Backend unavailable' }[status];

  return (
    <span className="connection-indicator" data-state={status} role="status" title={label}>
      <span className="connection-dot" aria-hidden="true" />
      <span className="connection-label">{label}</span>
    </span>
  );
}
