import { AlertTriangle, Info } from 'lucide-react';

export default function Notice({ kind = 'error', children, onClose }) {
  const Icon = kind === 'error' ? AlertTriangle : Info;
  const cls = kind === 'error' ? 'border-red-600 bg-red-50 text-red-900' : 'border-gold-500 bg-gold-50 text-ink';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-brand border px-3 py-2 text-sm ${cls}`}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex-1">{children}</div>
      {onClose && <button onClick={onClose} className="text-xs underline">Dismiss</button>}
    </div>
  );
}
