import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAdminAuditLog, useAdminAuditLogActions } from '@/hooks/use-admin-audit-log';
import { formatDateTime } from '@/lib/format';

const PAGE_SIZE = 20;

const ROLE_OPTIONS: { value: '' | 'ADMIN' | 'CUSTOMER'; label: string }[] = [
  { value: '', label: 'All roles' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'CUSTOMER', label: 'Student' },
];

const RESULT_OPTIONS: { value: '' | 'success' | 'failed'; label: string }[] = [
  { value: '', label: 'All results' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
];

export default function AdminAuditLogs() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [actorRole, setActorRole] = useState<'' | 'ADMIN' | 'CUSTOMER'>('');
  const [action, setAction] = useState('');
  const [result, setResult] = useState<'' | 'success' | 'failed'>('');

  const actions = useAdminAuditLogActions();
  const logs = useAdminAuditLog({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    actorRole: actorRole || undefined,
    action: action || undefined,
    success: result === '' ? undefined : result === 'success',
  });

  useEffect(() => {
    setPage(1);
  }, [search, actorRole, action, result]);

  const meta = logs.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Audit Logs"
        subtitle="Every login and action taken across the admin panel and student portal."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search email, name, action…"
            />
            <div className="w-36">
              <Select
                value={actorRole}
                onChange={(event) => setActorRole(event.target.value as '' | 'ADMIN' | 'CUSTOMER')}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-44">
              <Select value={action} onChange={(event) => setAction(event.target.value)}>
                <option value="">All actions</option>
                {actions.data?.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-32">
              <Select
                value={result}
                onChange={(event) => setResult(event.target.value as '' | 'success' | 'failed')}
              >
                {RESULT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        }
      />

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">Time</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Resource</th>
                <th className="px-5 py-3.5">Result</th>
                <th className="px-5 py-3.5">IP address</th>
              </tr>
            </thead>
            <tbody>
              {logs.isLoading &&
                Array.from({ length: 8 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {logs.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Failed to load audit logs.
                  </td>
                </tr>
              )}

              {!logs.isLoading &&
                !logs.isError &&
                logs.data &&
                logs.data.data.length === 0 && (
                  <EmptyState colSpan={6} message="No audit log entries match your filters." />
                )}

              {!logs.isLoading &&
                logs.data?.data.map((entry) => (
                  <tr key={entry.id} className="table-row">
                    <td className="px-5 py-4 text-slate-600">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-5 py-4">
                      {entry.actorEmail ? (
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {entry.actorName ?? entry.actorEmail}
                          </p>
                          <p className="truncate text-xs text-slate-500">{entry.actorEmail}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Unknown</span>
                      )}
                      {entry.actorRole && (
                        <span className="mt-1 inline-block">
                          <StatusBadge status={entry.actorRole === 'ADMIN' ? 'published' : 'in_app'} />
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-mono text-xs text-slate-700">{entry.action}</span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {entry.resourceType ? (
                        <span className="font-mono text-xs">
                          {entry.resourceType}
                          {entry.resourceId ? `/${entry.resourceId.slice(0, 8)}…` : ''}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={entry.success ? 'active' : 'failed'} />
                      {entry.statusCode && (
                        <span className="ml-1.5 text-xs text-slate-400">{entry.statusCode}</span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-500">
                      {entry.ipAddress ?? '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>
    </div>
  );
}
