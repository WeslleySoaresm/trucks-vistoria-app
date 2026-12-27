export function Skeleton({ className = '', width, height, style }) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ width, height, ...style }}
      aria-hidden="true"
    />
  );
}

export function SkeletonLines({ lines = 3, className = '' }) {
  return (
    <div className={`skeleton-lines ${className}`.trim()} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className={index === lines - 1 ? 'skeleton--short' : ''}
        />
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 4, columns = 4 }) {
  return (
    <div
      className="skeleton-card-grid"
      style={{ '--skeleton-columns': columns }}
      role="status"
      aria-label="Carregando dados"
      aria-live="polite"
    >
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-card" key={index}>
          <Skeleton className="skeleton--label" />
          <Skeleton className="skeleton--metric" />
          <Skeleton className="skeleton--caption" />
        </div>
      ))}
      <span className="sr-only">Carregando dados...</span>
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 5, label = 'Carregando registros' }) {
  return (
    <div className="skeleton-table" role="status" aria-label={label} aria-live="polite">
      <div
        className="skeleton-table-row skeleton-table-row--header"
        style={{ '--skeleton-table-columns': columns }}
      >
        {Array.from({ length: columns }, (_, index) => (
          <Skeleton key={index} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          className="skeleton-table-row"
          style={{ '--skeleton-table-columns': columns }}
          key={rowIndex}
        >
          {Array.from({ length: columns }, (_, columnIndex) => (
            <Skeleton key={columnIndex} />
          ))}
        </div>
      ))}
      <span className="sr-only">{label}...</span>
    </div>
  );
}

