// Quiet status message: icon + text on a soft tint. Used for every notice so
// warnings and errors look consistent instead of like alarms.

import { InfoIcon, AlertIcon, CircleCheckIcon, XIcon } from './Icons.jsx';

const TONES = {
  info: { cls: 'bg-brand-50 text-brand-800', Icon: InfoIcon },
  warn: { cls: 'bg-amber-50 text-amber-900', Icon: AlertIcon },
  error: { cls: 'bg-red-50 text-red-800', Icon: AlertIcon },
  ok: { cls: 'bg-emerald-50 text-emerald-800', Icon: CircleCheckIcon },
};

export default function Banner({ tone = 'info', children, onClose, closeLabel = 'Close', className = '' }) {
  const { cls, Icon } = TONES[tone] || TONES.info;
  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[15px] leading-snug ${cls} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0 opacity-80" />
      <div className="flex-1 min-w-0">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-1 -mt-0.5 p-1 rounded-full opacity-70 hover:opacity-100">
          <XIcon size={16} />
        </button>
      )}
    </div>
  );
}
