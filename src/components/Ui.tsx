import type { CSSProperties, ReactNode } from 'react';

export function SkeletonList({ count = 4, twoCol = false }: { count?: number; twoCol?: boolean }) {
  return (
    <div className={`cards-grid ${twoCol ? 'two-col' : ''}`} aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="skeleton-card anim-card" style={{ '--i': idx } as CSSProperties}>
          <div className="skeleton" style={{ width: 52, height: 52, borderRadius: 12, flex: 'none' }} />
          <div style={{ flex: 1, display: 'grid', gap: 8 }}>
            <div className="skeleton" style={{ height: 15, width: '58%' }} />
            <div className="skeleton" style={{ height: 12, width: '82%' }} />
            <div className="skeleton" style={{ height: 11, width: '40%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-card">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {description && <p className="muted" style={{ marginTop: 4 }}>{description}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}
