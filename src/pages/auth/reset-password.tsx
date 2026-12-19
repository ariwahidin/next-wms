import Head from 'next/head';
import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import AuthFeedbackToast, { AuthFeedback } from '@/components/auth/AuthFeedbackToast';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);
  const tokenHandled = useRef(false);

  useEffect(() => {
    if (!router.isReady || tokenHandled.current) return;
    tokenHandled.current = true;
    const value = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token');
    if (value) setToken(value);
    else setFeedback({ type: 'error', title: 'Reset link unavailable', message: 'This reset link is invalid or has expired. Request a new one to continue.' });
    window.history.replaceState(null, '', '/auth/reset-password');
  }, [router.isReady]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setFeedback(null);
    if (password !== confirmPassword) { setFeedback({ type: 'error', title: 'Passwords do not match', message: 'Enter the same password in both fields.' }); return; }
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) { setFeedback({ type: 'error', title: 'Password does not meet the requirements', message: 'Use a password between 12 and 72 bytes.' }); return; }
    setSubmitting(true);
    try {
      const response = await api.post('/auth/password/reset', { token, new_password: password });
      if (response.data?.success) {
        setComplete(true);
        setFeedback({ type: 'success', title: 'Password updated', message: 'Your password has been changed. Sign in with your new password.' });
      } else {
        setFeedback({ type: 'error', title: 'Password could not be updated', message: response.data?.message || 'This reset link is invalid or has expired.' });
      }
    } catch {
      setFeedback({ type: 'error', title: 'Password could not be updated', message: 'This reset link is invalid or has expired.' });
    } finally { setSubmitting(false); }
  };

  return (
    <>
      <Head><meta name="referrer" content="no-referrer" /><title>Reset Password | WMS</title></Head>
      <AuthFeedbackToast feedback={feedback} onClose={() => setFeedback(null)} />
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-2xl font-semibold text-slate-900">Set a new password</h1>
          {complete ? (
            <div className="mt-5 space-y-4"><p className="text-sm text-slate-600">All previous sessions have been signed out. You can now sign in with your new password.</p><Link href="/auth/login" className="inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Back to sign in</Link></div>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <p className="text-sm text-slate-600">Choose a password with at least 12 characters. This one-time link expires after 20 minutes.</p>
              <div><label htmlFor="new-password" className="mb-1 block text-sm font-medium text-slate-700">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></div>
              <div><label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-slate-700">Confirm password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></div>
              <button type="submit" disabled={submitting || !token} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{submitting ? 'Updating password...' : 'Update password'}</button>
            </form>
          )}
          {!complete && <div className="mt-6 text-center"><Link href="/auth/login" className="text-sm font-medium text-blue-700 hover:underline">Back to sign in</Link></div>}
        </section>
      </main>
    </>
  );
}
