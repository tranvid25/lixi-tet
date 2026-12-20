import React from 'react';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

export type ToastType = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export const ToastStack: React.FC<{ toasts: ToastItem[] }> = ({ toasts }) => (
  <div className="toast-container" aria-live="polite" aria-atomic="true">
    {toasts.map((t) => (
      <div key={t.id} className={`toast anim-pop-in ${t.type}`}>
        {t.type === 'success' && <CheckCircle2 size={16} />}
        {t.type === 'error' && <AlertCircle size={16} />}
        {t.type === 'info' && <Sparkles size={16} />}
        <span>{t.message}</span>
      </div>
    ))}
  </div>
);
