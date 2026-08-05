import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMyCertificates } from '@/hooks/use-portal';
import { formatDate } from '@/lib/format';

export default function PortalCertificates() {
  const certificates = useMyCertificates();

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900">My Certificates</h1>
        <p className="mt-1 text-sm text-slate-500">
          Certificates earned on completed courses.
        </p>
      </section>

      {certificates.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : certificates.data && certificates.data.data.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {certificates.data.data.map((certificate) => (
            <div
              key={certificate.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card"
            >
              <div className="flex h-36 items-center justify-center bg-gradient-to-br from-brand-600 to-indigo-700 p-6">
                <p className="text-center text-sm font-bold text-white/95">
                  Certificate of Completion
                </p>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-semibold text-slate-900">
                  {certificate.course.title}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Issued on {formatDate(certificate.issuedAt)}
                </p>
                <div className="mt-2">
                  <StatusBadge status={certificate.status} />
                </div>
                {certificate.certificateUrl && (
                  <a
                    href={certificate.certificateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn mt-4 bg-brand-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-brand-700"
                  >
                    Download PDF
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-lg font-medium text-slate-900">
            No certificates yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Complete a course to earn your first certificate!
          </p>
        </div>
      )}
    </div>
  );
}
