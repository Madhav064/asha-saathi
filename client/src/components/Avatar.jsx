// Small round initial, tinted by person type (pregnant / child / other),
// so lists can be scanned at a glance without extra badges.

const TINT = {
  pregnant: 'bg-rose-100 text-rose-700',
  child: 'bg-sky-100 text-sky-700',
  other: 'bg-stone-200 text-stone-600',
};

export default function Avatar({ name = '', type = 'other', size = 40 }) {
  const initial = [...(name.trim() || '?')][0].toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 rounded-full grid place-items-center font-semibold ${TINT[type] || TINT.other}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  );
}
