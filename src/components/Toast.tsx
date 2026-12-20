import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useTrip } from '../store/TripContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useTrip();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[1200] flex flex-col gap-2 w-[calc(100%-24px)] max-w-[400px] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const toneClasses =
          t.tone === 'success'
            ? 'bg-emerald-600 text-white border-emerald-500/40'
            : t.tone === 'warning'
              ? 'bg-amber-500 text-slate-950 border-amber-400/40'
              : t.tone === 'danger'
                ? 'bg-red-600 text-white border-red-500/40'
                : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-700/40 dark:border-slate-300/40';

        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning'
              ? AlertTriangle
              : t.tone === 'danger'
                ? XCircle
                : Info;

        return (
          <div
            key={t.id}
            className={`animate-slide-down pointer-events-auto flex items-center gap-2.5 px-3.5 py-3 rounded-2xl shadow-xl border text-sm font-medium ${toneClasses}`}
          >
            <Icon className="w-4.5 h-4.5 shrink-0" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() => dismissToast(t.id)}
              className="p-1 rounded-full opacity-80 hover:opacity-100 transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
