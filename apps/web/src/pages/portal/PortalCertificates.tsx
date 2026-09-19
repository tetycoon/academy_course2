import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { PortalPageHeader } from '@/components/portal/PortalPageHeader';
import { Reveal } from '@/components/motion/Reveal';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { Scene3D } from '@/components/three/Scene3D';
import { CertificateStaticVisual } from '@/components/three/StaticVisuals';
import { LazyCertificateScene } from '@/scenes/lazy-scenes';
import { useMyCertificates, useMyEnrollments } from '@/hooks/use-portal';
import { useCertificatePdf } from '@/hooks/use-certificate-pdf';
import { useCertificateEligibility } from '@/hooks/use-portal-quizzes';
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

function CourseEligibilityCard({ enrollmentId, courseId }: { enrollmentId: string; courseId: string }) {
  const { data: eligibility, isLoading } = useCertificateEligibility(courseId);

  if (isLoading) {
    return <Skeleton className="h-40 w-full rounded-surface" variant="rectangular" />;
  }

  if (!eligibility || eligibility.certificate) {
    return null;
  }

  const videosComplete = eligibility.courseContentCompleted;
  const quizzesComplete = eligibility.allQuizzesPassed;

  return (
    <div className="rounded-surface border border-slate-200/80 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
            Certificate Eligibility
          </span>
          <h3 className="text-base font-bold text-slate-900 truncate">
            {eligibility.courseTitle}
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            eligibility.eligible
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {eligibility.eligible ? 'Ready for Certificate' : 'In Progress'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className={`rounded-panel border p-3.5 text-xs ${
          videosComplete ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
        }`}>
          <div className="flex items-center justify-between font-semibold">
            <span className="text-slate-700">1. Video Lessons</span>
            <span className={videosComplete ? 'text-emerald-700' : 'text-slate-600'}>
              {eligibility.completedVideos} / {eligibility.totalVideos} watched
            </span>
          </div>
          <p className="mt-1 text-slate-500 text-[11px]">
            {videosComplete ? '✓ All lessons completed' : 'Watch all video lessons to 100%'}
          </p>
        </div>

        <div className={`rounded-panel border p-3.5 text-xs ${
          quizzesComplete ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60'
        }`}>
          <div className="flex items-center justify-between font-semibold">
            <span className="text-slate-700">2. Session Quizzes</span>
            <span className={quizzesComplete ? 'text-emerald-700' : 'text-amber-700 font-bold'}>
              {eligibility.passedQuizzesCount} / {eligibility.requiredQuizzesCount} passed
            </span>
          </div>
          <p className="mt-1 text-slate-500 text-[11px]">
            {quizzesComplete ? '✓ All session quizzes passed' : 'Strictly > 75% required on all sessions'}
          </p>
        </div>
      </div>

      {eligibility.quizzes && eligibility.quizzes.length > 0 && (
        <div className="mt-3.5 pt-3 border-t border-slate-100">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Session Quiz Status (Strict &gt; 75% to pass)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {eligibility.quizzes.map((q) => (
              <span
                key={q.quizId}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                  q.status === 'PASSED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : q.status === 'FAILED'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-slate-100 text-slate-600'
                }`}
                title={`Session ${q.sessionNumber}: ${q.title} (${q.status})`}
              >
                S{q.sessionNumber}: {q.status}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Link
          to={`/portal/course/${enrollmentId}`}
          className="btn-primary px-4 py-2 text-xs font-semibold"
        >
          Continue Course &amp; Quizzes
        </Link>
      </div>
    </div>
  );
}

export default function PortalCertificates() {
  const certificates = useMyCertificates();
  const enrollments = useMyEnrollments();
  const list = certificates.data?.data ?? [];
  const [featured, ...rest] = list;
  const enrollmentList = enrollments.data?.data ?? [];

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
            Complete a course and pass all session quizzes (&gt; 75%) to earn your certificate.
          </p>
        </div>
      )}

      {/* Course Certificate Eligibility Checklists for enrolled courses */}
      {enrollmentList.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Course Certificate Eligibility
          </h2>
          <div className="space-y-4">
            {enrollmentList.map((enrollment) => (
              <CourseEligibilityCard
                key={enrollment.id}
                enrollmentId={enrollment.id}
                courseId={enrollment.courseId}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
