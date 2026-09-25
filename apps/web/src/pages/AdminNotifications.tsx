import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminNotifications,
  useAdminNotificationMutations,
} from '@/hooks/use-admin-notifications';
import { useAdminCourseSubscriptions } from '@/hooks/use-courses';
import { useAdminCustomers } from '@/hooks/use-admin-customers';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { getApiError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/format';
import type {
  NotificationChannelType,
  NotificationStatusType,
  NotificationTypeType,
  SendNotificationInput,
} from '@/types';

const PAGE_SIZE = 10;

const TYPE_OPTIONS: { value: '' | NotificationTypeType; label: string }[] = [
  { value: '', label: 'All types' },
  { value: 'OTP', label: 'OTP' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'ENROLLMENT', label: 'Enrollment' },
  { value: 'SESSION', label: 'Session' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'NEW_COURSE', label: 'New Course' },
];

const STATUS_OPTIONS: { value: '' | NotificationStatusType; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SENT', label: 'Sent' },
  { value: 'FAILED', label: 'Failed' },
];

const CHANNEL_OPTIONS: { value: '' | NotificationChannelType; label: string }[] = [
  { value: '', label: 'All channels' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'IN_APP', label: 'In-App' },
];

export default function AdminNotifications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<'interest' | 'logs'>('interest');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'' | NotificationTypeType>('');
  const [channel, setChannel] = useState<'' | NotificationChannelType>('');
  const [status, setStatus] = useState<'' | NotificationStatusType>('');

  const subscriptions = useAdminCourseSubscriptions({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
  });

  const notifications = useAdminNotifications({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    type: type || undefined,
    channel: channel || undefined,
    status: status || undefined,
  });

  const [sendOpen, setSendOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, type, channel, status, tab]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setSendOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const meta = tab === 'interest' ? subscriptions.data?.meta : notifications.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Notifications & Course Interest"
        subtitle="View student Coming Soon course notifications and outbound message delivery logs."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder={tab === 'interest' ? "Search student or course…" : "Search notifications…"} />
            {tab === 'logs' && (
              <>
                <div className="w-40">
                  <Select value={type} onChange={(event) => setType(event.target.value as '' | NotificationTypeType)}>
                    {TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-36">
                  <Select value={channel} onChange={(event) => setChannel(event.target.value as '' | NotificationChannelType)}>
                    {CHANNEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-36">
                  <Select value={status} onChange={(event) => setStatus(event.target.value as '' | NotificationStatusType)}>
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <button
                  type="button"
                  onClick={() => setSendOpen(true)}
                  className="btn-primary px-4 py-2"
                >
                  Send Notification
                </button>
              </>
            )}
          </div>
        }
      />

      <div className="mb-6 flex gap-2 border-b border-slate-200" role="tablist" aria-label="Notification sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'interest'}
          onClick={() => setTab('interest')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${tab === 'interest' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Course Interest Requests ({subscriptions.data?.meta.total ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'logs'}
          onClick={() => setTab('logs')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${tab === 'logs' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Delivery Logs
        </button>
      </div>

      {tab === 'interest' ? (
        <div className="table-shell">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Course</th>
                  <th className="px-5 py-3.5">Request Type</th>
                  <th className="px-5 py-3.5">Course Status</th>
                  <th className="px-5 py-3.5">Requested Date</th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.isLoading &&
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={5} className="px-5 py-4">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))}

                {subscriptions.isError && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                      Failed to load course interest requests.
                    </td>
                  </tr>
                )}

                {!subscriptions.isLoading &&
                  !subscriptions.isError &&
                  subscriptions.data &&
                  subscriptions.data.data.length === 0 && (
                    <EmptyState colSpan={5} message="No course notification requests found." />
                  )}

                {!subscriptions.isLoading &&
                  subscriptions.data?.data.map((item) => (
                    <tr key={item.id} className="table-row">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{item.customer.name}</p>
                        <p className="text-xs text-slate-500">{item.customer.email}</p>
                        {item.customer.mobile && (
                          <p className="text-[11px] text-slate-400">{item.customer.mobile}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-900">
                        {item.course.title}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                          Course Notification
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={item.course.status} />
                      </td>
                      <td className="px-5 py-4 text-slate-500">
                        {formatDateTime(item.createdAt)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {meta && meta.pageCount > 1 && (
            <div className="border-t border-slate-100 p-4">
              <Pagination meta={meta} onPageChange={setPage} />
            </div>
          )}
        </div>
      ) : (
        <div className="table-shell">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head">
                <tr>
                  <th className="px-5 py-3.5">Notification</th>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Channel</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Sent</th>
                </tr>
              </thead>
              <tbody>
                {notifications.isLoading &&
                  Array.from({ length: 5 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={6} className="px-5 py-4">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))}

                {notifications.isError && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                      Failed to load notifications.
                    </td>
                  </tr>
                )}

                {!notifications.isLoading &&
                  !notifications.isError &&
                  notifications.data &&
                  notifications.data.data.length === 0 && (
                    <EmptyState colSpan={6} message="No notifications found." />
                  )}

                {!notifications.isLoading &&
                  notifications.data?.data.map((notification) => (
                    <tr key={notification.id} className="table-row">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">{notification.title}</p>
                        {notification.message && (
                          <p className="line-clamp-1 max-w-[20rem] text-xs text-slate-500">
                            {notification.message}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {notification.customer?.name ?? '—'}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={notification.type} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={notification.channel} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={notification.status} />
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatDateTime(notification.sentAt ?? notification.createdAt)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {meta && meta.pageCount > 1 && (
            <div className="border-t border-slate-100 p-4">
              <Pagination meta={meta} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      {sendOpen && <SendNotificationModal onClose={() => setSendOpen(false)} />}
    </div>
  );
}

type TargetMode = 'all' | 'course' | 'customers';

function SendNotificationModal({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const customers = useAdminCustomers({ page: 1, pageSize: 200 });
  const courses = useAdminCourses({ page: 1, pageSize: 200 });
  const mutations = useAdminNotificationMutations();

  const [mode, setMode] = useState<TargetMode>('all');
  const [courseId, setCourseId] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [type, setType] = useState<NotificationTypeType>('ENROLLMENT');
  const [channel, setChannel] = useState<NotificationChannelType>('EMAIL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const toggle = (id: string) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const input: SendNotificationInput = {
      type,
      channel,
      title,
      message: message || undefined,
    };

    if (mode === 'course') {
      if (!courseId) {
        toast.error('Select a course');
        return;
      }
      input.courseId = courseId;
    } else if (mode === 'customers') {
      const customerIds = Object.entries(selected)
        .filter(([, isSelected]) => isSelected)
        .map(([id]) => id);
      if (customerIds.length === 0) {
        toast.error('Select at least one customer');
        return;
      }
      input.customerIds = customerIds;
    }

    mutations.sendNotification.mutate(input, {
      onSuccess: () => {
        toast.success('Notification sent');
        onClose();
      },
      onError: (error) => toast.error(getApiError(error) ?? 'Failed to send notification'),
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Send Notification"
      maxWidth="max-w-xl"
      error={mutations.sendNotification.error}
      onClearError={mutations.sendNotification.reset}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="input-label">Send to</label>
          <div className="flex flex-wrap gap-3">
            {(
              [
                { value: 'all', label: 'All customers' },
                { value: 'course', label: 'Course enrollments' },
                { value: 'customers', label: 'Specific customers' },
              ] as { value: TargetMode; label: string }[]
            ).map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  mode === option.value
                    ? 'border-brand-500 bg-brand-50 text-brand-700'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="target-mode"
                  checked={mode === option.value}
                  onChange={() => setMode(option.value)}
                  className="h-4 w-4 text-brand-600"
                />
                {option.label}
              </label>
            ))}
          </div>
        </div>

        {mode === 'course' && (
          <div>
            <label htmlFor="notif-course" className="input-label">
              Course <span className="text-red-500">*</span>
            </label>
            <Select
              id="notif-course"
              required
              value={courseId}
              onChange={(event) => setCourseId(event.target.value)}
            >
              <option value="">Select course…</option>
              {courses.data?.data.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </Select>
          </div>
        )}

        {mode === 'customers' && (
          <div className="max-h-48 overflow-y-auto rounded-panel border border-slate-200">
            {customers.isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : customers.data && customers.data.data.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {customers.data.data.map((customer) => (
                  <li key={customer.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={selected[customer.id] ?? false}
                        onChange={() => toggle(customer.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                        {customer.name} · {customer.email}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No customers found.
              </p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="notif-type" className="input-label">
              Type
            </label>
            <Select
              id="notif-type"
              value={type}
              onChange={(event) => setType(event.target.value as NotificationTypeType)}
            >
              {TYPE_OPTIONS.filter((option) => option.value !== '').map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="notif-channel" className="input-label">
              Channel
            </label>
            <Select
              id="notif-channel"
              value={channel}
              onChange={(event) => setChannel(event.target.value as NotificationChannelType)}
            >
              {CHANNEL_OPTIONS.filter((option) => option.value !== '').map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <label htmlFor="notif-title" className="input-label">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="notif-title"
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="input-base"
          />
        </div>

        <div>
          <label htmlFor="notif-message" className="input-label">
            Message
          </label>
          <textarea
            id="notif-message"
            rows={3}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            className="input-base"
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={mutations.sendNotification.isPending}
            className="btn-secondary px-4 py-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutations.sendNotification.isPending}
            className="btn-primary px-4 py-2"
          >
            {mutations.sendNotification.isPending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
