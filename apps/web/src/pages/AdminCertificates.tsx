import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SearchInput } from '@/components/admin/SearchInput';
import { Select } from '@/components/admin/Select';
import { Pagination } from '@/components/admin/Pagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/axios';
import {
  useAdminCertificates,
  useAdminCertificateMutations,
} from '@/hooks/use-admin-certificates';
import { useAdminCustomers } from '@/hooks/use-admin-customers';
import { useAdminCourses } from '@/hooks/use-admin-courses';
import { formatDate } from '@/lib/format';
import type { CertificateStatusType } from '@/types';

const PAGE_SIZE = 10;

function CertificatePreviewLink({ certificateId }: { certificateId: string }) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(
    () => () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    },
    [objectUrl],
  );

  const openPreview = async () => {
    if (objectUrl) {
      window.open(objectUrl, '_blank');
      return;
    }
    if (pending) {
      return;
    }
    setPending(true);
    try {
      const data = (await api.get(`/certificates/${certificateId}/preview`, {
        responseType: 'arraybuffer',
      })) as unknown as ArrayBuffer;
      const url = URL.createObjectURL(
        new Blob([data], { type: 'application/pdf' }),
      );
      setObjectUrl(url);
      window.open(url, '_blank');
    } catch {
      window.alert('Failed to load certificate preview');
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={openPreview}
      className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-50"
    >
      {pending ? 'Preparing…' : 'Preview'}
    </button>
  );
}

const STATUS_OPTIONS: { value: '' | CertificateStatusType; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'GENERATED', label: 'Generated' },
  { value: 'SENT', label: 'Sent' },
  { value: 'REVOKED', label: 'Revoked' },
];

export default function AdminCertificates() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | CertificateStatusType>('');

  const certificates = useAdminCertificates({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
  });
  const mutations = useAdminCertificateMutations();

  const [generateOpen, setGenerateOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  const meta = certificates.data?.meta;

  return (
    <div>
      <AdminPageHeader
        title="Certificates"
        subtitle="Generate, send and revoke course completion certificates."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search certificate…" />
            <div className="w-40">
              <Select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as '' | CertificateStatusType)
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Generate Certificate
            </button>
          </div>
        }
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-3 font-medium text-slate-600">Certificate</th>
                <th className="px-5 py-3 font-medium text-slate-600">Customer</th>
                <th className="px-5 py-3 font-medium text-slate-600">Course</th>
                <th className="px-5 py-3 font-medium text-slate-600">Issued</th>
                <th className="px-5 py-3 font-medium text-slate-600">Status</th>
                <th className="px-5 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {certificates.isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={6} className="px-5 py-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))}

              {certificates.isError && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Failed to load certificates.
                  </td>
                </tr>
              )}

              {!certificates.isLoading &&
                !certificates.isError &&
                certificates.data &&
                certificates.data.data.length === 0 && (
                  <EmptyState colSpan={6} message="No certificates found." />
                )}

              {!certificates.isLoading &&
                certificates.data?.data.map((certificate) => (
                  <tr key={certificate.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-mono text-xs font-medium text-slate-900">
                        {certificate.certificateId}
                      </p>
                      <div className="mt-1 flex items-center gap-3">
                        <CertificatePreviewLink certificateId={certificate.id} />
                        {certificate.certificateUrl && (
                          <a
                            href={certificate.certificateUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-brand-600 hover:underline"
                          >
                            Original
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {certificate.customer.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {certificate.customer.email}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {certificate.course.title}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(certificate.issuedAt)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={certificate.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-3">
                        {certificate.status === 'GENERATED' && (
                          <button
                            type="button"
                            onClick={() =>
                              mutations.sendCertificate.mutate(certificate.id, {
                                onSuccess: () => toast.success('Certificate sent'),
                                onError: () => toast.error('Failed to send certificate'),
                              })
                            }
                            disabled={mutations.sendCertificate.isPending}
                            className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-50"
                          >
                            Send
                          </button>
                        )}
                        {certificate.status !== 'REVOKED' && (
                          <button
                            type="button"
                            onClick={() =>
                              mutations.revokeCertificate.mutate(certificate.id, {
                                onSuccess: () => toast.success('Certificate revoked'),
                                onError: () => toast.error('Failed to revoke certificate'),
                              })
                            }
                            disabled={mutations.revokeCertificate.isPending}
                            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>

      {generateOpen && <GenerateModal onClose={() => setGenerateOpen(false)} />}
    </div>
  );
}

function GenerateModal({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const customers = useAdminCustomers({ page: 1, pageSize: 200 });
  const courses = useAdminCourses({ page: 1, pageSize: 200 });
  const mutations = useAdminCertificateMutations();

  const [customerId, setCustomerId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [certificateUrl, setCertificateUrl] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    mutations.generateCertificate.mutate(
      {
        customerId,
        courseId,
        certificateUrl: certificateUrl || undefined,
      },
      {
        onSuccess: (result) => {
          const id = typeof result === 'string' ? result : '';
          toast.success(id ? `Generated ${id}` : 'Certificate generated');
          onClose();
        },
        onError: () => toast.error('Failed to generate certificate'),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Generate Certificate"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cert-customer" className="input-label">
              Customer <span className="text-red-500">*</span>
            </label>
            <Select
              id="cert-customer"
              required
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
            >
              <option value="">Select customer…</option>
              {customers.data?.data.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} ({customer.email})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="cert-course" className="input-label">
              Course <span className="text-red-500">*</span>
            </label>
            <Select
              id="cert-course"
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
        </div>

        <div>
          <label htmlFor="cert-url" className="input-label">
            Certificate URL
          </label>
          <input
            id="cert-url"
            value={certificateUrl}
            onChange={(event) => setCertificateUrl(event.target.value)}
            placeholder="https://example.com/certificate.pdf"
            className="input-base"
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={mutations.generateCertificate.isPending}
            className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutations.generateCertificate.isPending}
            className="btn bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {mutations.generateCertificate.isPending ? 'Generating…' : 'Generate'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
