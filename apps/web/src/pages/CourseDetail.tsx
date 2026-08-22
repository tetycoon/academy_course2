import { useParams, useNavigate } from 'react-router-dom';
import { useCourseBySlug } from '@/hooks/use-courses';
import { Price } from '@/components/ui/Price';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { EnrollOtpModal } from '@/components/enroll/EnrollOtpModal';
import { useState } from 'react';

export default function CourseDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: course, isLoading, isError } = useCourseBySlug(slug);
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const freePreviewVideo =
    course?.videos.find((video) => video.isFree) ?? null;

  const handleEnroll = () => {
    if (!course) {
      return;
    }
    if (course.isFree) {
      setIsEnrollOpen(true);
      return;
    }
    navigate(`/enroll/${course.slug}`);
  };

  if (isLoading) {
    return (
      <div className="container-page py-12">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="mt-4 h-6 w-full" />
            <Skeleton className="mt-2 h-6 w-2/3" />
            <Skeleton className="mt-8 h-64 w-full" variant="rectangular" />
          </div>
          <div>
            <Skeleton className="h-72 w-full" variant="rectangular" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Course not found</h1>
        <p className="mt-2 text-slate-500">
          The course you are looking for does not exist or has been removed.
        </p>
      </div>
    );
  }

  return (
    <>
      <Seo
        title={`${course.title} — Antony Online Courses`}
        description={course.description ?? undefined}
      />

      <section className="relative overflow-hidden bg-aurora py-14">
        <div className="pointer-events-none absolute right-0 top-0 h-64 w-1/2 rounded-full bg-brand-200/35 blur-3xl" />
        <div className="container-page">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-700">
            {course.category && <span>{course.category.name}</span>}
            {course.duration && (
              <>
                <span>&middot;</span>
                <span>{course.duration}</span>
              </>
            )}
            <span>&middot;</span>
            <span>{course._count?.enrollments ?? 0} students enrolled</span>
          </div>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold text-slate-900 sm:text-4xl">
            {course.title}
          </h1>
          {course.description && (
            <p className="mt-4 max-w-2xl text-slate-600">{course.description}</p>
          )}
        </div>
      </section>

      <div className="container-page grid gap-8 py-12 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {course.banner && (
            <img
              src={course.banner}
              alt={course.title}
              className="mb-8 w-full rounded-2xl object-cover shadow-card"
            />
          )}

          {freePreviewVideo && freePreviewVideo.videoUrl && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Free Preview
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-black">
                <video
                  className="aspect-video w-full"
                  controls
                  preload="metadata"
                  poster={course.banner ?? undefined}
                  src={freePreviewVideo.videoUrl}
                />
              </div>
              <p className="mt-3 text-sm text-slate-500">
                {freePreviewVideo.title}
              </p>
            </section>
          )}

          <section className="mb-10">
            <h2 className="mb-4 text-xl font-semibold text-slate-900">
              About This Course
            </h2>
            <p className="text-slate-600">
              {course.description || 'No description available yet.'}
            </p>
          </section>

          {getSyllabusModules(course.syllabus).length > 0 && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Course Syllabus
              </h2>
              <ol className="space-y-2">
                {getSyllabusModules(course.syllabus).map((module, index) => (
                  <li
                    key={module}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-5 py-3 text-sm text-slate-600"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                      {index + 1}
                    </span>
                    {module}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {course.benefits && course.benefits.length > 0 && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                What You Will Get
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {course.benefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-2 text-sm text-slate-600"
                  >
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {benefit}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {course.trainer && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Your Instructor
              </h2>
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-2xl font-bold text-brand-700">
                  {course.trainer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {course.trainer.name}
                  </h3>
                  {course.trainer.specialization && (
                    <p className="text-sm text-brand-600">
                      {course.trainer.specialization}
                    </p>
                  )}
                  {course.trainer.experience && (
                    <p className="text-xs text-slate-500">
                      {course.trainer.experience}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {course.videos.length > 0 && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Course Content
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                {course.videos.map((video, index) => (
                  <div
                    key={video.id}
                    className={`flex items-center gap-3 px-5 py-3 ${
                      index > 0 ? 'border-t border-slate-100' : ''
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {video.title}
                      </p>
                      {video.moduleName && (
                        <p className="text-xs text-slate-500">
                          {video.moduleName}
                        </p>
                      )}
                    </div>
                    {video.isFree && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        Free
                      </span>
                    )}
                    {video.duration && (
                      <span className="shrink-0 text-xs text-slate-400">
                        {video.duration}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {course.materials.length > 0 && (
            <section className="mb-10">
              <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Course Materials
              </h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                {course.materials.map((material, index) => (
                  <div
                    key={material.id}
                    className={`flex items-center justify-between px-5 py-3 ${
                      index > 0 ? 'border-t border-slate-100' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {material.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {material.type ?? 'Document'}
                      </p>
                    </div>
                    {material.fileSize != null && (
                      <span className="shrink-0 text-xs text-slate-400">
                        {formatFileSize(material.fileSize)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <div className="surface-glass sticky top-24 rounded-2xl p-6 shadow-[0_22px_48px_rgba(15,23,42,0.10)]">
            <div className="mb-1 text-3xl font-bold text-slate-900">
              <Price
                value={course.plans[0]?.price ?? 0}
                isFree={course.isFree}
              />
            </div>
            <p className="mb-5 text-sm text-slate-500">
              {course.isFree
                ? 'Enroll for free today'
                : `${course.plans.length} plan${course.plans.length === 1 ? '' : 's'} available`}
            </p>

            <button
              type="button"
              onClick={handleEnroll}
              className="btn w-full bg-brand-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {course.isFree ? 'Enroll Now' : 'Enroll Now — Pay Securely'}
            </button>

            <ul className="mt-6 space-y-3 text-sm text-slate-600">
              {course.isFree && (
                <li className="flex items-center gap-2">
                  <CheckIcon />
                  Free lifetime access
                </li>
              )}
              {course.batches.length > 0 && (
                <li className="flex items-center gap-2">
                  <CheckIcon />
                  Live batches included
                </li>
              )}
              {course.plans.some((plan) => plan.certAvailable) && (
                <li className="flex items-center gap-2">
                  <CheckIcon />
                  Certificate of completion
                </li>
              )}
              <li className="flex items-center gap-2">
                <CheckIcon />
                Downloadable materials
              </li>
            </ul>
          </div>

          {course.batches.length > 0 && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="mb-4 font-semibold text-slate-900">
                Upcoming Batches
              </h3>
              <ul className="space-y-4">
                {course.batches.map((batch) => (
                  <li key={batch.id}>
                    <p className="font-medium text-slate-900">{batch.name}</p>
                    <p className="text-xs text-slate-500">
                      {batch.slotTime}
                      {batch.startDate && (
                        <>
                          {' '}
                          &middot;{' '}
                          {new Date(batch.startDate).toLocaleDateString()}
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <EnrollOtpModal
        open={isEnrollOpen}
        onClose={() => setIsEnrollOpen(false)}
        courseTitle={course.title}
      />
    </>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0 text-emerald-500"
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <path
        fillRule="evenodd"
        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getSyllabusModules(syllabus: unknown): string[] {
  if (
    typeof syllabus === 'object' &&
    syllabus !== null &&
    'modules' in syllabus &&
    Array.isArray((syllabus as Record<string, unknown>).modules)
  ) {
    return ((syllabus as Record<string, unknown>).modules as unknown[]).filter(
      (module): module is string => typeof module === 'string',
    );
  }
  return [];
}
