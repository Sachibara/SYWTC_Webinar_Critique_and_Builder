export default function Spinner({ label = 'Loading…', className = '' }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 text-sm text-ink-500 ${className}`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-gold" aria-hidden="true" />
      {label}
    </span>
  );
}
