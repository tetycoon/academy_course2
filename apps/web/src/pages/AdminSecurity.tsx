import { useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { Pagination } from '@/components/admin/Pagination';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminAuthSessions,
  useAdminBlockedIps,
  useAdminSecurityMutations,
} from '@/hooks/use-admin-security';
import { getApiError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/format';
import type { AuthSessionSummary, BlockedIp } from '@/types';

const PAGE_SIZE = 15;

const REVOCATION_LABELS: Record<string, string> = {
  LOGOUT: 'Logged out',
  NEW_LOGIN: 'Signed in elsewhere',
  REFRESH_REUSE: 'Token reuse detected',
  EXPIRED: 'Expired',
  ADMIN_ACTION: 'Revoked by admin',
};

function deviceSummary(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Chrome\//.test(userAgent)
      ? 'Chrome'
      : /Safari\//.test(userAgent)
        ? 'Safari'
        : /Firefox\//.test(userAgent)
          ? 'Firefox'
          : 'Browser';
  const platform = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad/.test(userAgent)
      ? 'iOS'
      : /Mac OS X/.test(userAgent)
        ? 'macOS'
        : /Windows/.test(userAgent)
          ? 'Windows'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS';
  return `${browser} · ${platform}`;
}

export default function AdminSecurity() {
  const toast = useToast();
  const [sessionPage, setSessionPage] = useState(1);
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [blockPage, setBlockPage] = useState(1);
  const [includeExpired, setIncludeExpired] = useState(false);

  const [sessionToRevoke, setSessionToRevoke] = useState<AuthSessionSummary | null>(null);
  const [blockToRemove, setBlockToRemove] = useState<BlockedIp | null>(null);
  const [blockFormOpen, setBlockFormOpen] = useState(false);
  const [ipAddress, setIpAddress] = useState('');
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('60');

  const sessions = useAdminAuthSessions({ page: sessionPage, pageSize: PAGE_SIZE, includeRevoked });
  const blocks = useAdminBlockedIps({ page: blockPage, pageSize: PAGE_SIZE, includeExpired });
  const { revokeSession, blockIp, unblockIp } = useAdminSecurityMutations();

  const confirmRevoke = async () => {
    if (!sessionToRevoke) return;
    try {
      await revokeSession.mutateAsync(sessionToRevoke.id);
      toast.success('Session revoked. That device must sign in again.');
      setSessionToRevoke(null);
    } catch (error) {
      toast.error(getApiError(error) ?? 'Something went wrong. Please try again.');
    }
  };

  const submitBlock = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await blockIp.mutateAsync({
        ipAddress: ipAddress.trim(),
        reason: reason.trim(),
        expiresInMinutes: duration === 'permanent' ? undefined : Number(duration),
      });
      toast.success('Authentication from that address is now blocked.');
      setBlockFormOpen(false);
      setIpAddress('');
      setReason('');
      setDuration('60');
    } catch (error) {
      toast.error(getApiError(error) ?? 'Something went wrong. Please try again.');
    }
  };

  const confirmUnblock = async () => {
    if (!blockToRemove) return;
    try {
      await unblockIp.mutateAsync(blockToRemove.id);
      toast.success('IP unblocked.');
      setBlockToRemove(null);
    } catch (error) {
      toast.error(getApiError(error) ?? 'Something went wrong. Please try again.');
    }
  };

  return (
    <div className="space-y-10">
      <AdminPageHeader
        title="Security"
        subtitle="Active sign-in sessions and authentication IP blocks. Every action here is recorded in the audit log."
      />

      <section
        aria-labelledby="sessions-heading"
        className="rounded-panel border border-amber-200 bg-amber-50/70 p-4 text-sm leading-6 text-amber-900"
      >
        <p className="flex gap-2">
          <Icon name="eye" size={18} />
          <span>
            <strong>One active session per account.</strong> Signing in on a new device automatically
            ends the previous session. Blocks created here apply to the sign-in endpoints only — they
            never take the rest of the site offline, and automatic blocks always expire on their own.
          </span>
        </p>
      </section>

      <section aria-labelledby="sessions-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="sessions-heading" className="text-lg font-semibold text-slate-900">
            Sign-in sessions
          </h2>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={includeRevoked}
              onChange={(event) => {
                setIncludeRevoked(event.target.checked);
                setSessionPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300"
            />
            Include ended sessions
          </label>
        </div>

        <div className="table-shell">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Device</th>
                  <th className="px-5 py-3.5">IP address</th>
                  <th className="px-5 py-3.5">Last used</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sessions.isLoading &&
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={6} className="px-5 py-4">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))}

                {sessions.isError && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      Failed to load sessions.
                    </td>
                  </tr>
                )}

                {!sessions.isLoading && sessions.data?.data.length === 0 && (
                  <EmptyState colSpan={6} message="No sessions to show." />
                )}

                {!sessions.isLoading &&
                  sessions.data?.data.map((session) => (
                    <tr key={session.id} className="table-row">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {session.user?.name ?? 'Unknown user'}
                        </p>
                        <p className="text-xs text-slate-500">{session.user?.email ?? session.userId}</p>
                        <span className="mt-1 inline-block">
                          <StatusBadge status={session.role === 'ADMIN' ? 'published' : 'in_app'} />
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{deviceSummary(session.userAgent)}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        {session.ipAddress ?? '—'}
                      </td>
                      <td className="px-5 py-4 text-slate-600">{formatDateTime(session.lastUsedAt)}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={session.active ? 'active' : 'failed'} />
                        {!session.active && session.revocationReason && (
                          <p className="mt-1 text-xs text-slate-400">
                            {REVOCATION_LABELS[session.revocationReason] ?? session.revocationReason}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {session.active ? (
                          <button
                            type="button"
                            onClick={() => setSessionToRevoke(session)}
                            className="text-sm font-medium text-red-600 hover:text-red-700"
                          >
                            Revoke
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {sessions.data?.meta && (
            <Pagination meta={sessions.data.meta} onPageChange={setSessionPage} />
          )}
        </div>
      </section>

      <section aria-labelledby="blocks-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="blocks-heading" className="text-lg font-semibold text-slate-900">
            Blocked IP addresses
          </h2>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={includeExpired}
                onChange={(event) => {
                  setIncludeExpired(event.target.checked);
                  setBlockPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300"
              />
              Include expired
            </label>
            <button type="button" onClick={() => setBlockFormOpen(true)} className="btn-primary px-4 py-2">
              Block an IP
            </button>
          </div>
        </div>

        <div className="table-shell">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3.5">IP address</th>
                  <th className="px-5 py-3.5">Reason</th>
                  <th className="px-5 py-3.5">Source</th>
                  <th className="px-5 py-3.5">Created</th>
                  <th className="px-5 py-3.5">Expires</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {blocks.isLoading &&
                  Array.from({ length: 3 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={6} className="px-5 py-4">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))}

                {blocks.isError && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      Failed to load blocked IPs.
                    </td>
                  </tr>
                )}

                {!blocks.isLoading && blocks.data?.data.length === 0 && (
                  <EmptyState colSpan={6} message="No IP addresses are blocked." />
                )}

                {!blocks.isLoading &&
                  blocks.data?.data.map((block) => (
                    <tr key={block.id} className="table-row">
                      <td className="px-5 py-4 font-mono text-xs text-slate-700">{block.ipAddress}</td>
                      <td className="px-5 py-4 max-w-md text-slate-600">{block.reason}</td>
                      <td className="px-5 py-4">
                        <StatusBadge status={block.automatic ? 'pending' : 'published'} />
                        <p className="mt-1 text-xs text-slate-400">
                          {block.automatic ? 'Detected automatically' : (block.createdByEmail ?? 'Admin')}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{formatDateTime(block.createdAt)}</td>
                      <td className="px-5 py-4 text-slate-600">
                        {block.expiresAt ? (
                          formatDateTime(block.expiresAt)
                        ) : (
                          <span className="font-medium text-red-600">Permanent</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setBlockToRemove(block)}
                          className="text-sm font-medium text-brand-600 hover:text-brand-700"
                        >
                          Unblock
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {blocks.data?.meta && <Pagination meta={blocks.data.meta} onPageChange={setBlockPage} />}
        </div>
      </section>

      <Modal open={blockFormOpen} onClose={() => setBlockFormOpen(false)} title="Block an IP address" error={blockIp.error} onClearError={blockIp.reset}>
        <form onSubmit={submitBlock} className="space-y-5">
          <div className="rounded-panel border border-amber-200 bg-amber-50/70 p-3 text-xs leading-5 text-amber-900">
            A public IP is often shared by many people (office Wi-Fi, mobile networks, VPNs). Blocking
            one stops <strong>everyone</strong> behind it from signing in. Prefer a short duration
            unless you are certain.
          </div>

          <Input
            label="IP address"
            value={ipAddress}
            onChange={(event) => setIpAddress(event.target.value)}
            placeholder="203.0.113.42"
            required
          />

          <Input
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Credential stuffing seen in the audit log"
            required
          />

          <div>
            <label htmlFor="block-duration" className="mb-1.5 block text-sm font-medium text-slate-700">
              Duration
            </label>
            <select
              id="block-duration"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              className="w-full rounded-panel border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              <option value="60">1 hour</option>
              <option value="360">6 hours</option>
              <option value="1440">24 hours</option>
              <option value="10080">7 days</option>
              <option value="permanent">Permanent (no expiry)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setBlockFormOpen(false)}
              className="btn-secondary px-5 py-2.5"
            >
              Cancel
            </button>
            <button type="submit" disabled={blockIp.isPending} className="btn-primary px-5 py-2.5">
              {blockIp.isPending ? 'Blocking…' : 'Block IP'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(sessionToRevoke)}
        onClose={() => setSessionToRevoke(null)}
        onConfirm={confirmRevoke}
        title="Revoke this session?"
        message={`${sessionToRevoke?.user?.email ?? 'This user'} will be signed out immediately and must sign in again.`}
        confirmLabel="Revoke"
        isPending={revokeSession.isPending}
      />

      <ConfirmDialog
        open={Boolean(blockToRemove)}
        onClose={() => setBlockToRemove(null)}
        onConfirm={confirmUnblock}
        title="Unblock this address?"
        message={`Authentication from ${blockToRemove?.ipAddress ?? 'this address'} will be allowed again immediately.`}
        confirmLabel="Unblock"
        isPending={unblockIp.isPending}
      />
    </div>
  );
}
