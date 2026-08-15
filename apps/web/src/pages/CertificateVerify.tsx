import { useParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import { formatDate } from '@/lib/format';
import type { CertificateVerifyResult } from '@/types';
import { Loading } from '@/components/ui/Loading';

export default function CertificateVerify() {
  const { certId } = useParams<{ certId: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['certificate', 'verify', certId],
    queryFn: () =>
      httpGet<CertificateVerifyResult>(`/certificates/verify/${certId}`),
    enabled: !!certId,
    retry: false,
  });

  if (isLoading) {
    return <Loading text="Verifying certificate..." />;
  }

  const revoked = !!data && data.status === 'REVOKED';
  const valid = !!data && data.valid;

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
            valid ? 'bg-emerald-100' : 'bg-rose-100'
          }`}
        >
          <svg
            className={`h-9 w-9 ${valid ? 'text-emerald-600' : 'text-rose-600'}`}
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            {valid ? (
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            ) : (
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            )}
          </svg>
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          {isError ? 'Certificate Not Found' : revoked ? 'Certificate Revoked' : 'Certificate Verified'}
        </h1>

        {isError ? (
          <>
            <p className="mt-2 text-sm text-slate-600">
              We could not find a certificate with this ID. Please double-check
              the link you received.
            </p>
            <p className="mt-4 font-mono text-xs text-slate-400">{certId}</p>
          </>
        ) : data ? (
          <>
            <p className={`mt-2 text-sm ${revoked ? 'text-rose-600' : 'text-emerald-700'}`}>
              {revoked
                ? 'This certificate has been revoked by Antony Courses and is no longer valid.'
                : 'This certificate was issued by Antony Courses and is genuine.'}
            </p>

            <dl className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Certificate ID</dt>
                <dd className="font-mono text-xs font-semibold text-slate-900">
                  {data.certificateId}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Awarded to</dt>
                <dd className="font-semibold text-slate-900">{data.customerName}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Course</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {data.courseTitle}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Issued on</dt>
                <dd className="font-semibold text-slate-900">{formatDate(data.issuedAt)}</dd>
              </div>
            </dl>
          </>
        ) : null}

        <div className="mt-7 space-y-3">
          <Link
            to="/courses"
            className="btn w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Browse Courses
          </Link>
          <Link
            to="/"
            className="block w-full text-sm text-brand-600 hover:underline"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
