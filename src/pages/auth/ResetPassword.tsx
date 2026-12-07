import { useState, type FormEvent } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { KeyRound } from 'lucide-react';
import { AuthShell, PasswordField } from '@/components/support/AuthShell';
import { Button } from '@/components/ui';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/context/ToastContext';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setError(undefined);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError('This reset link has expired. Request a new one from the sign-in page.');
    toast({ title: 'Password updated', body: 'You are signed in with your new password.' });
    navigate('/dashboard', { replace: true });
  };

  return (
    <AuthShell switchPrompt="Remembered it?" switchTo="/login" switchLabel="Sign in">
      <span className="eyebrow"><KeyRound className="size-3.5" aria-hidden /> Reset password</span>
      <h1 className="mt-4 text-3xl font-extrabold text-ink-900 sm:text-4xl">Choose a new password</h1>
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        <PasswordField label="New password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <PasswordField label="Confirm new password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={error} />
        <Button type="submit" block size="lg" loading={busy}>Save new password</Button>
      </form>
    </AuthShell>
  );
}
