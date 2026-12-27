import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export default function AsyncState({
  type = 'empty',
  title,
  message,
  onRetry,
  retryLabel = 'Tentar novamente',
  compact = false
}) {
  const isError = type === 'error';
  const Icon = isError ? AlertTriangle : Inbox;

  return (
    <section
      className={`async-state async-state--${type}${compact ? ' async-state--compact' : ''}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <span className="async-state-icon"><Icon size={24} /></span>
      <div className="async-state-copy">
        <h3>{title}</h3>
        {message && <p>{message}</p>}
      </div>
      {isError && onRetry && (
        <button type="button" className="async-state-retry" onClick={onRetry}>
          <RefreshCw size={16} />
          {retryLabel}
        </button>
      )}
    </section>
  );
}

