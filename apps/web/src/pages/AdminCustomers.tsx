import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import {
  useAdminCustomers,
  useAdminCustomer,
  useAdminCustomerMutations,
} from '@/hooks/use-admin-customers';
import { formatDate } from '@/lib/format';
import { getApiError } from '@/lib/api-error';
import { CreateImportCustomerModal } from '@/components/admin/customers/CreateImportCustomerModal';
import type { CustomerListItem, UpdateCustomerInput } from '@/types';

const PAGE_SIZE = 10;

export default function AdminCustomers() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const customers = useAdminCustomers({ page, pageSize: PAGE_SIZE, search: debouncedSearch || undefined });
  const mutations = useAdminCustomerMutations();

  const [editTarget, setEditTarget] = useState<CustomerListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomerListItem | null>(null);
  const [createImportOpen, setCreateImportOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDelete = () => {
    if (!deleteTarget) {
      return;
    }
    mutations.deleteCustomer.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Deleted "${deleteTarget.name}"`);
        setDeleteTarget(null);
      },
      onError: () => toast.error('Failed to delete customer'),
    });
  };

  const meta = customers.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Customers"
        subtitle="Manage registered users, their enrollments and payments."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, email, mobile…"
            />
            <button
              type="button"
              onClick={() => setCreateImportOpen(true)}
              className="btn-primary px-4 py-2 text-sm font-semibold inline-flex items-center gap-2 shrink-0 shadow-sm"
            >
              + Create / Import Customer
            </button>
          </div>
        }
      />

      <div className="table-shell">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5">Enrollments</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {customers.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Failed to load customers.
                  </td>
                </tr>
              )}

              {!customers.isLoading &&
                !customers.isError &&
                customers.data &&
                customers.data.data.length === 0 && (
                  <EmptyState colSpan={6} message="No customers match your search." />
                )}

              {!customers.isLoading &&
                customers.data?.data.map((customer) => (
                  <tr key={customer.id} className="table-row">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                          {customer.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{customer.name}</p>
                          <p className="truncate text-xs text-slate-500">{customer.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{customer.mobile ?? '—'}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {[customer.city, customer.state].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {customer._count?.enrollments ?? 0}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(customer.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setEditTarget(customer)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(customer)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {meta && (
          <Pagination meta={meta} onPageChange={setPage} />
        )}
      </div>

      {editTarget && (
        <EditCustomerModal
          customerId={editTarget.id}
          onClose={() => setEditTarget(null)}
        />
      )}

      {createImportOpen && (
        <CreateImportCustomerModal
          open={createImportOpen}
          onClose={() => setCreateImportOpen(false)}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        isPending={mutations.deleteCustomer.isPending}
      />
    </div>
  );
}

function EditCustomerModal({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const { data: customer, isLoading } = useAdminCustomer(customerId);
  const mutations = useAdminCustomerMutations();
  const [form, setForm] = useState<UpdateCustomerInput>({});
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name,
        mobile: customer.mobile ?? '',
        city: customer.city ?? '',
        state: customer.state ?? '',
      });
      setError(null);
    }
  }, [customer]);

  const update = (key: keyof UpdateCustomerInput, value: string) => {
    setError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    mutations.updateCustomer.mutate(
      { id: customerId, input: form },
      {
        onSuccess: () => {
          toast.success('Customer updated');
          onClose();
        },
        onError: (err: unknown) => {
          setError(err);
          toast.error(getApiError(err) || 'Failed to update customer');
        },
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit Customer"
      maxWidth="max-w-xl"
      error={error}
      onClearError={() => setError(null)}
    >
      {isLoading || !customer ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="customer-name" className="input-label">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="customer-name"
              required
              value={form.name ?? ''}
              onChange={(event) => update('name', event.target.value)}
              className="input-base"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-mobile" className="input-label">
                WhatsApp Number
              </label>
              <input
                id="customer-mobile"
                value={form.mobile ?? ''}
                onChange={(event) => update('mobile', event.target.value)}
                className="input-base"
              />
            </div>
            <div>
              <label htmlFor="customer-city" className="input-label">
                City
              </label>
              <input
                id="customer-city"
                value={form.city ?? ''}
                onChange={(event) => update('city', event.target.value)}
                className="input-base"
              />
            </div>
          </div>
          <div>
            <label htmlFor="customer-state" className="input-label">
              State
            </label>
            <input
              id="customer-state"
              value={form.state ?? ''}
              onChange={(event) => update('state', event.target.value)}
              className="input-base"
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={mutations.updateCustomer.isPending}
              className="btn-secondary px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutations.updateCustomer.isPending}
              className="btn-primary px-4 py-2"
            >
              {mutations.updateCustomer.isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
