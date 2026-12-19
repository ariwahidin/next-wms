import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface AuthFeedback {
  type: 'success' | 'error';
  title: string;
  message: string;
}

export default function AuthFeedbackToast({ feedback, onClose }: { feedback: AuthFeedback | null; onClose: () => void }) {
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(onClose, 6000);
    return () => window.clearTimeout(timer);
  }, [feedback, onClose]);

  if (!feedback) return null;
  const success = feedback.type === 'success';

  return (
    <div className="fixed right-4 top-4 z-[100] w-[min(420px,calc(100vw-2rem))] animate-in slide-in-from-top-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xl" role={success ? 'status' : 'alert'}>
      <div className="flex items-start gap-3">
        {success ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{feedback.title}</p>
          <p className="mt-1 text-sm leading-5 text-slate-600">{feedback.message}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Dismiss notification" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
