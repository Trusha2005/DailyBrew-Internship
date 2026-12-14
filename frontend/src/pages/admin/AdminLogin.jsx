import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import CoffeeIllustration from '../../components/chat/CoffeeIllustration.jsx';
import Button from '../../components/common/Button.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import useAuth from '../../hooks/useAuth.js';
import { getAdminDestination } from '../../services/adminNavigation.js';

const fieldClass = 'min-h-12 w-full rounded-control border border-border-strong/60 bg-vanilla px-4 text-base text-espresso placeholder:text-muted/80';

export default function AdminLogin() {
  const { admin, checking, error, login } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState('');
  const submitting = useRef(false);
  const destination = getAdminDestination(state?.from);

  async function handleSubmit(event) {
    event.preventDefault();
    if (checking || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFormError('');
    try {
      await login(email.trim(), password);
    } catch (failure) {
      setFormError(failure.status === 401 ? 'Invalid email or password.' : failure.message);
    } finally {
      setPassword('');
      setVisible(false);
      submitting.current = false;
      setPending(false);
    }
  }

  if (!checking && admin?.role === 'admin') return <Navigate to={destination} replace />;

  return (
    <main className="grid min-h-dvh md:grid-cols-[0.95fr_1.05fr]">
      <section className="relative isolate flex min-w-0 flex-col items-center justify-between gap-3 overflow-hidden bg-espresso px-6 py-5 text-center text-vanilla md:gap-8 md:px-10 md:py-12" aria-label="Daily Brew">
        <div className="pointer-events-none absolute -z-10 aspect-square w-[min(65vw,37rem)] rounded-full border border-caramel/20" />
        <p className="eyebrow text-caramel">Daily Brew</p>
        <div>
          <div className="mx-auto mb-1 w-30 sm:w-44 md:mb-8 md:w-full">
            <CoffeeIllustration />
          </div>
          <p className="font-display text-4xl leading-[1.03] md:text-5xl xl:text-7xl">
            Behind every<br /><em className="text-caramel">better brew.</em>
          </p>
          <p className="mt-2 text-sm text-sidebar-muted md:mt-6">Intelligence. Insights. Exceptional coffee.</p>
        </div>
        <p className="eyebrow text-sidebar-muted">Internal management workspace</p>
      </section>
      <section className="flex min-w-0 flex-col bg-vanilla px-6 py-5 sm:px-12 md:py-12 lg:px-16">
        <Link to="/" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-coffee hover:underline">
          <ArrowLeft size={17} aria-hidden="true" /> Back to Brew Buddy
        </Link>
        <div className="mx-auto my-auto w-full max-w-md py-6 md:py-12">
          <div className="mb-4 grid size-10 place-items-center rounded-control bg-cream text-coffee md:mb-5 md:size-12">
            <ShieldCheck size={23} aria-hidden="true" />
          </div>
          <p className="eyebrow mb-3 text-coffee">Admin Studio</p>
          <h1 className="font-display text-4xl leading-tight text-espresso sm:text-5xl">Welcome back.</h1>
          <p className="mt-2 text-sm text-muted sm:text-base">Sign in to your management workspace.</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 md:mt-7 md:space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-espresso" htmlFor="admin-email">Email</label>
              <input className={fieldClass} type="email" id="admin-email" autoComplete="username"
                value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"
                required maxLength={254} disabled={pending} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-espresso" htmlFor="admin-password">Password</label>
              <div className="relative">
                <input className={fieldClass + ' pr-14'} type={visible ? 'text' : 'password'}
                  id="admin-password" autoComplete="current-password" value={password}
                  onChange={(event) => setPassword(event.target.value)} required maxLength={256} disabled={pending} />
                <button type="button" className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-control text-coffee hover:bg-cream"
                  aria-label={visible ? 'Hide password' : 'Show password'} aria-controls="admin-password"
                  onClick={() => setVisible(!visible)} disabled={pending}>
                  {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>
            {(formError || error) && <p className="rounded-control bg-error-bg p-3 text-sm text-error" role="alert">{formError || error}</p>}
            <Button type="submit" className="min-h-12 w-full" disabled={checking || pending}>
              {(checking || pending) && <LoadingSpinner label={checking ? 'Checking session' : 'Signing in'} />}
              {checking ? 'Checking session…' : pending ? 'Signing in…' : 'Sign in to Admin Studio'}
              {!checking && !pending && <ArrowRight size={17} aria-hidden="true" />}
            </Button>
          </form>
        </div>
        <footer className="space-y-1 border-t border-border pt-4 text-xs text-muted">
          <p>Authorized personnel only. Secure internal access.</p>
          <p>Thoughtfully brewed with intelligence.</p>
        </footer>
      </section>
    </main>
  );
}
