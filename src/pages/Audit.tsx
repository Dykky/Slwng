import { useEffect, useState, type CSSProperties } from 'react';
import { IconAlert, IconChevronDown, IconClock, IconShield, IconUser } from '../components/Icons';
import { EmptyState, SkeletonList } from '../components/Ui';
import { listAuditLogs } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { errorMessage } from '../lib/messages';
import type { AuditLog } from '../types';

function actionClass(action: string): string {
  const upper = action.toUpperCase();
  if (upper.includes('INSERT') || upper.includes('CREATE') || upper.includes('APPROVE')) return 'open';
  if (upper.includes('DELETE') || upper.includes('REJECT') || upper.includes('SUSPEND')) return 'danger';
  return 'upcoming';
}

export default function Audit() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listAuditLogs()
      .then((result) => {
        if (!active) return;
        setLogs(result.logs);
        setNames(result.names);
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Audit</h1>
          <p className="page-subtitle">
            200 perubahan terakhir. Log ini bersifat <em>append-only</em>, tidak dapat diubah atau dihapus.
          </p>
        </div>
        <span className="tag open">
          <IconShield size={13} />
          <span>Immutable Log</span>
        </span>
      </div>

      {error && (
        <div className="notice error" role="alert">
          <IconAlert size={18} style={{ flex: 'none', marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {logs === null && !error && <SkeletonList count={5} />}

      {logs?.length === 0 && (
        <EmptyState
          icon={<IconShield size={24} />}
          title="Belum ada catatan audit"
          description="Aktivitas perubahan data penting akan tercatat otomatis di sini."
        />
      )}

      {logs && logs.length > 0 && (
        <ul className="list">
          {logs.map((log, idx) => {
            const actorName = (log.actor && names[log.actor]) ?? (log.actor ? 'Pengguna lain' : 'Sistem');
            return (
              <li key={log.id} className="audit-card anim-card" style={{ '--i': idx } as CSSProperties}>
                <details>
                  <summary>
                    <div className="grow">
                      <div className="row-card-title">
                        <span className={`tag ${actionClass(log.action)}`}>{log.action}</span>
                        <span className="chip mono">{log.table_name}</span>
                        {log.reason && <span className="chip">{log.reason}</span>}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                        <span className="meta-row" style={{ fontSize: '0.82rem' }}>
                          <IconUser size={13} />
                          <span>{actorName}</span>
                        </span>
                        <span className="meta-row" style={{ fontSize: '0.82rem' }}>
                          <IconClock size={13} />
                          <span>{formatDateTime(log.at)}</span>
                        </span>
                      </div>
                    </div>
                    <IconChevronDown size={18} className="audit-chevron" />
                  </summary>
                  <div className="audit-body">
                    <pre>{JSON.stringify({ sebelum: log.old_data, sesudah: log.new_data }, null, 2)}</pre>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
