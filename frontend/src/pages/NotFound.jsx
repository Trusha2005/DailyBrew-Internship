import { MapPinOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/common/EmptyState.jsx';

export default function NotFound() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Page not found"
      description="We couldn’t find that page."
      action={<Link to="/" className="font-semibold underline">Return to Coffee Assistant</Link>}
    />
  );
}
