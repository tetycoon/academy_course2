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
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search name, email, mobile…"
          />
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">Customer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Contact</th>
                <th className="px-5 py-3 font-medium text-slate-600">Location</th>
                <th className="px-5 py-3 font-medium text-slate-600">Enrollments</th>
                <th className="px-5 py-3 font-medium text-slate-600">Joined</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                  <tr key={customer.id} className="hover:bg-slate-50">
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

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name,
        mobile: customer.mobile ?? '',
        city: customer.city ?? '',
        state: customer.state ?? '',
      });
    }
  }, [customer]);

  const update = (key: keyof UpdateCustomerInput, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    mutations.updateCustomer.mutate(
      { id: customerId, input: form },
      {
        onSuccess: () => {
          toast.success('Customer updated');
          onClose();
        },
        onError: () => toast.error('Failed to update customer'),
      },
    );
  };

  return (
    <Modal open onClose={onClose} title="Edit Customer" maxWidth="max-w-xl">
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
                Mobile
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
              className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutations.updateCustomer.isPending}
              className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {mutations.updateCustomer.isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
