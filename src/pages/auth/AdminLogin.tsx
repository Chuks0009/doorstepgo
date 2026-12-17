import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from '@/lib/router-compat';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CircleAlert, ShieldCheck, UserRound } from 'lucide-react';
import { PasswordField, safeNext } from '@/components/support/AuthShell';
import { Button, Input, Logo } from '@/components/ui';
import { authService } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useForm, usePageMeta } from '@/hooks';
import { required } from '@/utils/validation';

const schema = {
  username: [required('Enter your staff username')],
  password: [required('Enter your password')],
};

/** Staff-only sign in: unique username + password, separate from customer accounts. */
export default function AdminLoginPage() {
  usePageMeta('Staff sign in', 'DoorstepGo operations console sign in.');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'), '/admin');
  const toast = useToast();
  const { user } = useAuth();
  const f = useForm({ username: '', password: '' }, schema);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (user && (user.role === 'admin' || user.role === 'dispatcher')) return <Navigate to={next.startsWith('/admin') ? next : '/admin'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!f.check()) return;
    setBusy(true);
    const res = await authService.loginStaff(f.values.username, f.values.password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      f.patch({ password: '' });
      return;
    }
    toast({ title: `Signed in as ${res.data.username ?? res.data.name}`, body: 'Welcome to the operations console.' });
    navigate(next.startsWith('/admin') ? next : '/admin', { replace: true });
  };

  return (
    <div className="noise bg-ink-radial relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden className="grid-lines absolute inset-0 opacity-60" />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="relative w-full max-w-md">
        <Link to="/" aria-label="DoorstepGo home" className="mx-auto block w-fit"><Logo tone="light" className="h-10 w-auto" /></Link>

        <div className="mt-8 rounded-3xl border border-white/10 bg-white p-6 shadow-lift sm:p-8">
          <span className="eyebrow"><ShieldCheck className="size-3.5" aria-hidden /> Staff only</span>
          <h1 className="font-headline mt-4 text-3xl text-ink-900">Operations console</h1>
          <p className="mt-2 text-text-2">Sign in with the username and password issued to you by a DoorstepGo admin.</p>

          <AnimatePresence>
            {error && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <p role="alert" className="mt-6 flex items-start gap-2 rounded-xl border border-red-200 bg-crit-bg px-4 py-3 text-sm font-medium text-crit">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} noValidate className="mt-6 space-y-5">
            <Input label="Username" required autoComplete="username" autoCapitalize="none" spellCheck={false} icon={<UserRound />} placeholder="your.username" {...f.field('username')} />
            <PasswordField label="Password" required autoComplete="current-password" placeholder="Your password" {...f.field('password')} />
            <Button type="submit" block size="lg" variant="ink" loading={busy} iconRight={<ArrowRight className="size-4" />}>Sign in to console</Button>
          </form>
          <p className="mt-6 text-center text-xs text-muted">Forgot your password? Ask another admin to reset it for you.</p>
        </div>

        <Link to="/login" className="mx-auto mt-6 flex w-fit items-center gap-1.5 rounded-lg text-sm font-semibold text-white/60 hover:text-white">
          <ArrowLeft className="size-4" aria-hidden /> Customer sign in
        </Link>
      </motion.div>
    </div>
  );
}
