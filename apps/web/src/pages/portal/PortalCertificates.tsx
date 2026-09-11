import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { Reveal } from '@/components/motion/Reveal';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { Scene3D } from '@/components/three/Scene3D';
import { CertificateStaticVisual } from '@/components/three/StaticVisuals';
import { LazyCertificateScene } from '@/scenes/lazy-scenes';
import { useMyCertificates } from '@/hooks/use-portal';
import { useCertificatePdf } from '@/hooks/use-certificate-pdf';
import { formatDate } from '@/lib/format';
import type { PortalCertificate } from '@/hooks/use-portal';

/**
 * The featured certificate: a cinematic 3D reveal on a lit pedestal, with the
 * certificate's real details and every action rendered as ordinary HTML beside
 * the canvas — nothing important lives inside WebGL.
 */
function FeaturedCertificate({ certificate }: { certificate: PortalCertificate }) {
  const { url, isLoading } = useCertificatePdf(certificate.id, true);
  const revoked = certificate.status === 'REVOKED';

  return (
    <section className="card-elevated overflow-hidden">
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <Scene3D
          className="aspect-[4/3] w-full lg:aspect-auto lg:min-h-[24rem]"
          fallback={<CertificateStaticVisual muted={revoked} />}
        >
          <LazyCertificateScene muted={revoked} />
        </Scene3D>

        <div className="flex flex-col justify-center p-6 sm:p-8">
          <span className="eyebrow w-fit">
            <Icon name="award" size={13} />
            {revoked ? 'Revoked certificate' : 'Latest achievement'}
          </span>

          <h2 className="mt-5 text-xl font-bold leading-tight tracking-tight text-slate-900 sm:text-2xl">
            {certificate.course.title}
          </h2>

          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <dt className="text-slate-500">Certificate ID</dt>
              <dd className="truncate font-mono text-xs font-semibold text-slate-900">
                {certificate.certificateId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <dt className="text-slate-500">Issued on</dt>
              <dd className="font-semibold text-slate-900">
                {formatDate(certificate.issuedAt)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Status</dt>
              <dd>
                <StatusBadge status={certificate.status} />
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {url ? (
              <a
                href={url}
                download={`${certificate.certificateId}.pdf`}
                className="btn-primary flex-1 py-3"
              >
                <Icon name="download" size={16} />
                Download PDF
              </a>
            ) : (
              <button type="button" disabled className="btn-primary flex-1 py-3">
                {isLoading ? 'Preparing PDF…' : 'PDF unavailable'}
              </button>
            )}
            <a
              href={`/certificates/verify/${certificate.certificateId}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary flex-1 py-3"
            >
              <Icon name="shield" size={16} />
              Verify
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function CertificateCard({ certificate }: { certificate: PortalCertificate }) {
  const { url, isLoading } = useCertificatePdf(certificate.id, true);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-soft transition-all duration-300 hover:border-amber-200 hover:shadow-lift">
      {isLoading || !url ? (
        <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-brand-600 to-violet-700 p-6">
          <span className="pointer-events-none absolute inset-2 rounded-panel border-2 border-[#c9a227]/50" />
          <p className="relative text-center text-sm font-bold text-white/95">
            Certificate of Completion
          </p>
        </div>
      ) : (
        <iframe
          title={`Preview of ${certificate.certificateId}`}
          src={url}
          className="h-36 w-full border-0"
          loading="lazy"
        />
      )}

      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 font-semibold leading-6 text-slate-900">
          {certificate.course.title}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          Issued on {formatDate(certificate.issuedAt)}
        </p>
        <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
          {certificate.certificateId}
        </p>

        <div className="mt-3">
          <StatusBadge status={certificate.status} />
        </div>

        <div className="mt-auto flex gap-2 pt-5">
          {url && (
            <a
              href={url}
              download={`${certificate.certificateId}.pdf`}
              className="btn-soft flex-1 justify-center"
            >
              <Icon name="download" size={15} />
              Download
            </a>
          )}
          <a
            href={`/certificates/verify/${certificate.certificateId}`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary shrink-0 px-3 py-2.5 text-xs"
            aria-label={`Verify certificate ${certificate.certificateId}`}
          >
            <Icon name="shield" size={15} />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function PortalCertificates() {
  const certificates = useMyCertificates();
  const list = certificates.data?.data ?? [];
  const [featured, ...rest] = list;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="My certificates"
        description="Certificates earned on completed courses — download or share the public verification link."
      />

      {/* The printed name is fixed at the moment the certificate is issued, so
          editing the profile name later changes nothing here. A genuine typo has
          to go through support, who can verify identity first. */}
      <p className="rounded-panel border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
        Your certificate is issued in your registered name and cannot be edited from your
        profile. Need to change the name on a certificate? Please contact our support team.
      </p>

      {certificates.isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-80 w-full rounded-surface" variant="rectangular" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-64 w-full rounded-surface" variant="rectangular" />
            <Skeleton className="h-64 w-full rounded-surface" variant="rectangular" />
          </div>
        </div>
      ) : featured ? (
        <>
          <Reveal>
            <FeaturedCertificate certificate={featured} />
          </Reveal>

          {rest.length > 0 && (
            <>
              <h2 className="pt-2 text-base font-semibold text-slate-900">
                All certificates
                <span className="ml-2 text-sm font-normal text-slate-400">({list.length})</span>
              </h2>
              <StaggerGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" step={0.07}>
                {rest.map((certificate) => (
                  <StaggerItem key={certificate.id} className="h-full">
                    <CertificateCard certificate={certificate} />
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </>
          )}
        </>
      ) : (
        <div className="card-surface p-14 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <Icon name="award" size={28} />
          </span>
          <p className="mt-5 text-lg font-semibold text-slate-900">No certificates yet</p>
          <p className="mt-1.5 text-sm text-slate-500">
            Complete a course to earn your first certificate.
          </p>
        </div>
      )}
    </div>
  );
}
