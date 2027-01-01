import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { httpGet } from '@/lib/axios';
import { formatDate } from '@/lib/format';
import type { CertificateVerifyResult } from '@/types';
import { Loading } from '@/components/ui/Loading';
import { Seo } from '@/components/ui/Seo';
import { Icon } from '@/components/ui/Icon';
import { ResultBadge } from '@/components/payment/ResultBadge';
import { Scene3D } from '@/components/three/Scene3D';
import { CertificateStaticVisual } from '@/components/three/StaticVisuals';
import { LazyCertificateScene } from '@/scenes/lazy-scenes';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export default function CertificateVerify() {
  const { certId } = useParams<{ certId: string }>();
  const reducedMotion = useReducedMotion();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['certificate', 'verify', certId],
    queryFn: () => httpGet<CertificateVerifyResult>(`/certificates/verify/${certId}`),
    enabled: !!certId,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="bg-hero-light">
        <Loading fullHeight text="Verifying certificate…" />
      </div>
    );
  }

  const revoked = !!data && data.status === 'REVOKED';
  const valid = !!data && data.valid;

  const title = isError
    ? 'Certificate not found'
    : revoked
      ? 'Certificate revoked'
      : 'Certificate verified';

  const rise = (delay: number) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <>
      <Seo
        title={`${title} — Tech Tycoon Academy`}
        description="Verify the authenticity of a certificate issued by Tech Tycoon Academy."
      />

      <div className="relative isolate min-h-[calc(100vh-4rem)] overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -left-24 top-16 h-72 w-72 rounded-full bg-brand-200/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-violet-200/20 blur-3xl" />

        <div className="container-page py-14 sm:py-20">
          <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-2">
            {/* Certificate reveal — decorative; every fact is in the panel beside it */}
            {!isError && (
              <motion.div className="order-2 lg:order-1" {...rise(0.1)}>
                <Scene3D
                  className="mx-auto aspect-[4/3] w-full max-w-lg rounded-hero"
                  fallback={<CertificateStaticVisual muted={revoked} />}
                >
                  <LazyCertificateScene muted={revoked} />
                </Scene3D>
              </motion.div>
            )}

            <div className={isError ? 'mx-auto max-w-md lg:col-span-2' : 'order-1 lg:order-2'}>
              <div className="card-glass p-8 text-center sm:p-9">
                <ResultBadge tone={valid ? 'success' : isError ? 'neutral' : 'error'} />

                <motion.h1
                  className="mt-7 text-2xl font-bold tracking-tight text-slate-900"
                  {...rise(0.7)}
                >
                  {title}
                </motion.h1>

                {isError ? (
                  <motion.div {...rise(0.78)}>
                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      We could not find a certificate with this ID. Please double-check the link you
                      received.
                    </p>
                    <p className="mt-4 break-all font-mono text-xs text-slate-400">{certId}</p>
                  </motion.div>
                ) : data ? (
                  <>
                    <motion.p
                      className={`mt-3 text-sm leading-6 ${
                        revoked ? 'text-red-600' : 'text-emerald-700'
                      }`}
                      {...rise(0.78)}
                    >
                      {revoked
                        ? 'This certificate has been revoked by Tech Tycoon Academy and is no longer valid.'
                        : 'This certificate was issued by Tech Tycoon Academy and is genuine.'}
                    </motion.p>

                    <motion.dl
                      className="mt-7 space-y-3 rounded-panel border border-slate-200/70 bg-white/70 p-5 text-left text-sm"
                      {...rise(0.86)}
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <dt className="text-slate-500">Certificate ID</dt>
                        <dd className="truncate font-mono text-xs font-semibold text-slate-900">
                          {data.certificateId}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <dt className="text-slate-500">Awarded to</dt>
                        <dd className="truncate font-semibold text-slate-900">
                          {data.customerName}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <dt className="text-slate-500">Course</dt>
                        <dd className="truncate text-right font-semibold text-slate-900">
                          {data.courseTitle}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Issued on</dt>
                        <dd className="font-semibold text-slate-900">{formatDate(data.issuedAt)}</dd>
                      </div>
                    </motion.dl>
                  </>
                ) : null}

                <motion.div className="mt-8 space-y-3" {...rise(0.94)}>
                  <Link to="/courses" className="btn-primary w-full py-3">
                    Browse Courses
                    <Icon name="arrow-right" size={16} />
                  </Link>
                  <Link to="/" className="btn-ghost w-full">
                    Return to Home
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
