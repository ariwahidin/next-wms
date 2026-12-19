import Head from 'next/head';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import AuthFeedbackToast, { AuthFeedback } from '@/components/auth/AuthFeedbackToast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AuthFeedback | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true); setFeedback(null);
    try {
      const response = await api.post('/auth/password/forgot', { email: email.trim() });
      if (response.data?.success) {
        setFeedback({ type: 'success', title: 'Request received', message: response.data.message || 'If the email matches an account, reset instructions will be sent.' });
      } else {
        setFeedback({ type: 'error', title: 'Request not sent', message: response.data?.message || 'We could not process your request. Please try again.' });
      }
    } catch {
      setFeedback({ type: 'error', title: 'Request not sent', message: 'We could not process your request. Please try again.' });
    } finally { setSubmitting(false); }
  };

  return (
    <>
      <Head><meta name="referrer" content="no-referrer" /><title>Forgot Password | WMS</title></Head>
      <AuthFeedbackToast feedback={feedback} onClose={() => setFeedback(null)} />
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h1 className="text-2xl font-semibold text-slate-900">Forgot your password?</h1>
          <p className="mt-2 text-sm text-slate-600">Enter your WMS account email. If it matches an account, we will send a link to reset your password.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-slate-700" htmlFor="reset-email">Account email</label>
            <input id="reset-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            <button type="submit" disabled={submitting} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{submitting ? 'Sending request...' : 'Send reset link'}</button>
          </form>
          <div className="mt-6 text-center"><Link href="/auth/login" className="text-sm font-medium text-blue-700 hover:underline">Back to sign in</Link></div>
        </section>
      </main>
    </>
  );
}
