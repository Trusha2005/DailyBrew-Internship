import { LoaderCircle } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading', className = 'size-4' }) {
  return (
    <>
      <LoaderCircle aria-hidden="true" className={`motion-safe:animate-spin ${className}`} />
      <span className="sr-only">{label}</span>
    </>
  );
}
