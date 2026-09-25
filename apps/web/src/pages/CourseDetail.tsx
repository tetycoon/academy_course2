import { useRef, useState, type ReactNode } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import {
  useCourseBySlug,
  useMySubscribedCourseIds,
  useSubscribeCourseNotification,
} from '@/hooks/use-courses';
import { useMyEnrollments } from '@/hooks/use-portal';
import { useCustomerStore } from '@/store/customer-store';
import type { CourseModuleLevel, CourseSyllabusModule } from '@/types';
import { Price } from '@/components/ui/Price';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';
import { getApiError } from '@/lib/api-error';
import { EnrollOtpModal } from '@/components/enroll/EnrollOtpModal';
import Checkout from '@/pages/Checkout';
import { Modal } from '@/components/ui/Modal';
import { Scene3D } from '@/components/three/Scene3D';
import { CourseStaticVisual } from '@/components/three/StaticVisuals';
import { LazyCourseScene } from '@/scenes/lazy-scenes';
import { Reveal } from '@/components/motion/Reveal';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { resolveMediaUrl } from '@/lib/format';

/** Category-driven accent + 3D showcase topic so each course reads distinctly but stays on-brand. */
const ACCENTS: Array<{ match: RegExp; hex: string; className: string; topic: string }> = [
  { match: /web|frontend|full.?stack/i, hex: '#2563eb', className: 'bg-brand-500', topic: 'web' },
  { match: /data|analytic|science|python/i, hex: '#7c3aed', className: 'bg-violet-500', topic: 'data' },
  { match: /\bai\b|machine|ml|deep/i, hex: '#6366f1', className: 'bg-indigo-500', topic: 'data' },
  { match: /cloud|devops/i, hex: '#06b6d4', className: 'bg-cyan-500', topic: 'cloud' },
  { match: /security|cyber/i, hex: '#10b981', className: 'bg-emerald-500', topic: 'security' },
  { match: /ui|ux|design/i, hex: '#ec4899', className: 'bg-pink-500', topic: 'design' },
  { match: /mobile|flutter|android|ios/i, hex: '#f97316', className: 'bg-orange-500', topic: 'mobile' },
];

function accentFor(name?: string | null) {
  const found = name ? ACCENTS.find((accent) => accent.match.test(name)) : undefined;
  return found ?? { hex: '#2563eb', className: 'bg-brand-500', topic: 'web' };
}

export default function CourseDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: course, isLoading, isError } = useCourseBySlug(slug);
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const customer = useCustomerStore((state) => state.customer);
  const myEnrollments = useMyEnrollments(!!customer);
  const mySubscribedCourseIds = useMySubscribedCourseIds(!!customer);
  const subscribeNotification = useSubscribeCourseNotification();
  const toast = useToast();

  const activeEnrollment = myEnrollments.data?.data.find(
    (enrollment) => enrollment.course.id === course?.id,
  );
  const isComingSoon = course?.status === 'COMING_SOON';
  const isSubscribed = Boolean(
    course?.id && mySubscribedCourseIds.data?.includes(course.id),
  );

  const heroRef = useRef<HTMLElement>(null);
  const sceneProgress = useRef(0);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    sceneProgress.current = reducedMotion ? 0 : value;
  });
  const visualOpacity = useTransform(scrollYProgress, [0, 0.9], [1, 0.4]);

  const freePreviewVideo = course?.videos.find((video) => video.isFree) ?? null;

  const handleNotify = () => {
    if (!course) return;
    if (!customer) {
      toast.error('Please sign in to subscribe for notifications');
      navigate(`/login?redirect=${encodeURIComponent(`/courses/${course.slug}`)}`);
      return;
    }
    if (isSubscribed) return;

    subscribeNotification.mutate(course.id, {
      onSuccess: (data) => {
        toast.success(data.message || "✓ You're on the notification list!");
      },
      onError: (err) => {
        toast.error(getApiError(err) || 'Failed to subscribe');
      },
    });
  };

  const handleEnroll = () => {
    if (!course) return;
    if (isComingSoon) {
      handleNotify();
      return;
    }
    if (activeEnrollment) {
      navigate(`/portal/my-courses/${activeEnrollment.id}`);
      return;
    }
    if (course.isFree) {
      setIsEnrollOpen(true);
      return;
    }
    setIsCheckoutOpen(true);
  };

  if (isLoading) {
    return (
      <div className="bg-aurora">
        <div className="container-page py-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
            <div>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-5 h-12 w-3/4" />
              <Skeleton className="mt-4 h-5 w-full" />
              <Skeleton className="mt-2 h-5 w-2/3" />
              <Skeleton className="mt-8 h-12 w-52 rounded-soft" variant="rectangular" />
            </div>
            <Skeleton className="aspect-[4/3] w-full rounded-hero" variant="rectangular" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="container-page py-28 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-panel bg-slate-50 text-slate-400">
          <Icon name="search" size={28} />
        </span>
        <h1 className="mt-6 text-2xl font-bold text-slate-900">Course not found</h1>
        <p className="mt-2 text-slate-500">
          The course you are looking for does not exist or has been removed.
        </p>
        <Link to="/courses" className="btn-primary mt-8 px-6 py-3">
          Browse all courses
          <Icon name="arrow-right" size={16} />
        </Link>
      </div>
    );
  }

  const accent = accentFor(course.category?.name);
  const syllabusModules = getSyllabusModules(course.syllabus);
  const syllabusLevels = groupModulesByLevel(syllabusModules);
  const students = course._count?.enrollments ?? 0;
  const lowestPrice = course.plans.length
    ? Math.min(...course.plans.map((plan) => Number(plan.price)))
    : 0;

  return (
    <>
      <Seo
        title={`${course.title} — Tech Tycoon Academy`}
        description={course.description ?? undefined}
      />

      {/* ================= Hero ================= */}
      <section ref={heroRef} className="relative isolate overflow-hidden bg-hero-light">
        <div className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-brand-200/25 blur-3xl" />

        <div className="container-page relative grid items-center gap-10 py-14 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.88fr)] lg:py-20">
          <Reveal className="max-w-2xl">
            <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-sm">
              <Link to="/courses" className="text-slate-500 transition-colors hover:text-brand-700">
                Courses
              </Link>
              <span className="text-slate-300">/</span>
              {course.category && (
                <>
                  <Link
                    to={`/courses?category=${course.category.id}`}
                    className="text-slate-500 transition-colors hover:text-brand-700"
                  >
                    {course.category.name}
                  </Link>
                  <span className="text-slate-300">/</span>
                </>
              )}
              <span className="truncate font-medium text-slate-700">{course.title}</span>
            </nav>

            <h1 className="text-3xl font-extrabold leading-tight tracking-[-0.035em] text-slate-900 sm:text-4xl lg:text-5xl">
              {course.title}
            </h1>

            {course.description && (
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                {course.description}
              </p>
            )}

            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">Students</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">{students}</dd>
              </div>
              {course.duration && (
                <div>
                  <dt className="text-xs uppercase tracking-wider text-slate-400">Duration</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">{course.duration}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">Lessons</dt>
                <dd className="mt-1 text-lg font-semibold text-slate-900">
                  {course.videos.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">
                  {activeEnrollment ? 'Status' : 'From'}
                </dt>
                <dd className="mt-1">
                  {activeEnrollment ? (
                    <span className="inline-flex items-center gap-1.5 text-lg font-semibold text-emerald-600">
                      <Icon name="check-circle" size={16} className="text-emerald-500" />
                      Enrolled
                    </span>
                  ) : isComingSoon ? (
                    <span className="inline-flex items-center gap-1.5 text-lg font-semibold text-amber-600">
                      <Icon name="clock" size={16} className="text-amber-500" />
                      Coming Soon
                    </span>
                  ) : (
                    <Price value={lowestPrice} isFree={course.isFree} className="text-lg" />
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <MagneticButton
                onClick={handleEnroll}
                disabled={isComingSoon && (subscribeNotification.isPending || isSubscribed)}
                className={`btn-primary w-full px-7 py-3.5 sm:w-auto ${
                  isComingSoon && isSubscribed
                    ? '!bg-emerald-600 !text-white hover:!bg-emerald-700'
                    : isComingSoon
                    ? '!bg-amber-600 !text-white hover:!bg-amber-700'
                    : ''
                }`}
              >
                {activeEnrollment
                  ? 'Continue Learning'
                  : isComingSoon
                    ? subscribeNotification.isPending
                      ? 'Adding...'
                      : isSubscribed
                        ? "✓ You're on the list"
                        : 'Notify Me'
                    : course.isFree
                      ? 'Enroll Now'
                      : 'Enroll Now — Pay Securely'}
                <Icon name="arrow-right" size={16} />
              </MagneticButton>
              {freePreviewVideo && (
                <a href="#free-preview" className="btn-secondary w-full px-7 py-3.5 sm:w-auto">
                  <Icon name="play" size={16} />
                  Watch free preview
                </a>
              )}
            </div>
          </Reveal>

          {/* Course showcase — decorative, mirrors the home hero's object language */}
          <motion.div
            className="pointer-events-none relative mx-auto w-full max-w-lg lg:max-w-none"
            style={reducedMotion ? undefined : { opacity: visualOpacity }}
          >
            <Scene3D
              className="aspect-[4/3] w-full rounded-hero"
              fallback={<CourseStaticVisual accentClass={accent.className} />}
            >
              <LazyCourseScene progressRef={sceneProgress} accent={accent.hex} topic={accent.topic} />
            </Scene3D>
          </motion.div>
        </div>
      </section>

      {/* ================= Body ================= */}
      <div className="bg-aurora pb-20">
        <div className="container-page grid gap-10 pt-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-8">
            {course.banner && (
              <Reveal>
                <img
                  src={resolveMediaUrl(course.banner)}
                  alt={course.title}
                  className="w-full rounded-surface object-cover shadow-lift"
                />
              </Reveal>
            )}

            {freePreviewVideo?.videoUrl && (
              <Reveal>
                <section id="free-preview" className="card-surface p-6">
                  <SectionTitle icon="play" title="Free preview" />
                  <div className="mt-5 overflow-hidden rounded-panel border border-slate-900/10 bg-slate-900 shadow-lift">
                    <video
                      className="aspect-video w-full"
                      controls
                      preload="metadata"
                      poster={course.banner ? resolveMediaUrl(course.banner) : undefined}
                      src={resolveMediaUrl(freePreviewVideo.videoUrl)}
                    />
                  </div>
                  <p className="mt-3 text-sm text-slate-500">{freePreviewVideo.title}</p>
                </section>
              </Reveal>
            )}

            <Reveal>
              <section className="card-surface p-6">
                <SectionTitle icon="book" title="About this course" />
                <p className="mt-4 leading-7 text-slate-600">
                  {course.description || 'No description available yet.'}
                </p>
              </section>
            </Reveal>

            {syllabusModules.length > 0 && (
              <Reveal>
                <section className="card-surface p-6">
                  <SectionTitle
                    icon="layers"
                    title="Course syllabus"
                    meta={`${syllabusModules.length} ${syllabusModules.length === 1 ? 'module' : 'modules'} · Beginner to advanced`}
                  />
                  <div className="mt-6 space-y-7">
                    {syllabusLevels.map((group) => (
                      <div key={group.level}>
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${LEVEL_STYLES[group.level]}`}
                        >
                          {group.level}
                        </span>
                        <ol className="mt-3 space-y-2.5">
                          {group.modules.map((module, index) => (
                            <li
                              key={module.title}
                              className="group rounded-panel border border-slate-200/80 bg-white px-5 py-4 transition-all duration-300 hover:border-brand-200 hover:shadow-soft"
                            >
                              <div className="flex items-center gap-4">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                                  {index + 1}
                                </span>
                                <p className="text-sm font-semibold text-slate-900">{module.title}</p>
                              </div>
                              {module.topics.length > 0 && (
                                <ul className="ml-12 mt-2.5 space-y-1.5">
                                  {module.topics.map((topic) => (
                                    <li
                                      key={topic}
                                      className="flex items-start gap-2 text-sm text-slate-500"
                                    >
                                      <Icon
                                        name="check"
                                        size={13}
                                        className="mt-1 shrink-0 text-slate-300"
                                      />
                                      {topic}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                </section>
              </Reveal>
            )}

            {course.benefits && course.benefits.length > 0 && (
              <Reveal>
                <section className="card-surface p-6">
                  <SectionTitle icon="sparkles" title="What you will get" />
                  <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                    {course.benefits.map((benefit) => (
                      <li
                        key={benefit}
                        className="flex items-start gap-2.5 rounded-panel bg-slate-50/70 px-4 py-3 text-sm text-slate-600"
                      >
                        <Icon
                          name="check-circle"
                          size={18}
                          className="mt-px shrink-0 text-emerald-500"
                        />
                        {benefit}
                      </li>
                    ))}
                  </ul>
                </section>
              </Reveal>
            )}

            {course.trainer && (
              <Reveal>
                <section className="card-surface overflow-hidden p-6">
                  <SectionTitle icon="academic" title="Your instructor" />
                  <div className="mt-5 flex flex-col items-start gap-5 rounded-panel bg-gradient-to-br from-brand-50 via-white to-violet-50 p-6 sm:flex-row sm:items-center">
                    {course.trainer.image ? (
                      <img
                        src={resolveMediaUrl(course.trainer.image)}
                        alt={course.trainer.name}
                        className="h-20 w-20 shrink-0 rounded-full object-cover shadow-lift ring-4 ring-white"
                      />
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-2xl font-bold text-white shadow-lift ring-4 ring-white">
                        {course.trainer.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {course.trainer.name}
                      </h3>
                      {course.trainer.specialization && (
                        <p className="mt-0.5 text-sm font-medium text-brand-600">
                          {course.trainer.specialization}
                        </p>
                      )}
                      {course.trainer.experience && (
                        <p className="mt-2 inline-flex rounded-full bg-white px-3 py-1 text-xs text-slate-500 shadow-soft">
                          {course.trainer.experience}
                        </p>
                      )}
                      {course.trainer.bio && (
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          {course.trainer.bio}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {course.videos.length > 0 && (
              <Reveal>
                <section className="card-surface overflow-hidden">
                  <div className="p-6 pb-0">
                    <SectionTitle
                      icon="video"
                      title="Course content"
                      meta={`${course.videos.length} ${course.videos.length === 1 ? 'lesson' : 'lessons'}`}
                    />
                  </div>
                  <ul className="mt-5">
                    {course.videos.map((video, index) => (
                      <li
                        key={video.id}
                        className="flex items-center gap-3.5 border-t border-slate-100 px-6 py-3.5 transition-colors hover:bg-brand-50/40"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {video.title}
                          </p>
                          {video.moduleName && (
                            <p className="truncate text-xs text-slate-500">{video.moduleName}</p>
                          )}
                        </div>
                        {video.isFree && (
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Free
                          </span>
                        )}
                        {video.duration && (
                          <span className="shrink-0 text-xs tabular-nums text-slate-400">
                            {video.duration}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              </Reveal>
            )}

            {course.materials.length > 0 && (
              <Reveal>
                <section className="card-surface overflow-hidden">
                  <div className="p-6 pb-0">
                    <SectionTitle icon="download" title="Course materials" />
                  </div>
                  <ul className="mt-5">
                    {course.materials.map((material) => (
                      <li
                        key={material.id}
                        className="flex items-center justify-between gap-4 border-t border-slate-100 px-6 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
                            <Icon name="book" size={15} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {material.title}
                            </p>
                            <p className="text-xs uppercase tracking-wide text-slate-400">
                              {material.type ?? 'Document'}
                            </p>
                          </div>
                        </div>
                        {material.fileSize != null && (
                          <span className="shrink-0 text-xs tabular-nums text-slate-400">
                            {formatFileSize(material.fileSize)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              </Reveal>
            )}
          </div>

          {/* ---------------- Sidebar ---------------- */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card-glass overflow-hidden">
              <div className="bg-gradient-brand px-6 py-5 text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">
                  {activeEnrollment
                    ? 'Access status'
                    : course.isFree
                      ? 'Free course'
                      : 'Starting from'}
                </p>
                <p className="mt-1 text-3xl font-bold">
                  {activeEnrollment ? (
                    <span className="inline-flex items-center gap-2">
                      <Icon name="check-circle" size={26} className="text-emerald-300" />
                      Enrolled
                    </span>
                  ) : isComingSoon ? (
                    <span className="inline-flex items-center gap-2">
                      <Icon name="clock" size={24} className="text-amber-300" />
                      Coming Soon
                    </span>
                  ) : course.isFree ? (
                    'Free'
                  ) : (
                    <Price value={lowestPrice} className="!text-white" />
                  )}
                </p>
              </div>

              <div className="p-6">
                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={isComingSoon && (subscribeNotification.isPending || isSubscribed)}
                  className={`btn-primary w-full py-3.5 ${
                    isComingSoon && isSubscribed
                      ? '!bg-emerald-600 !text-white hover:!bg-emerald-700'
                      : isComingSoon
                      ? '!bg-amber-600 !text-white hover:!bg-amber-700'
                      : ''
                  }`}
                >
                  {activeEnrollment
                    ? 'Continue Learning'
                    : isComingSoon
                      ? subscribeNotification.isPending
                        ? 'Adding...'
                        : isSubscribed
                          ? "✓ You're on the list"
                          : 'Notify Me'
                      : course.isFree
                        ? 'Enroll Now'
                        : 'Enroll Now — Pay Securely'}
                </button>

                <ul className="mt-6 space-y-3 text-sm text-slate-600">
                  {course.isFree && <Perk>Free lifetime access</Perk>}
                  {course.batches.length > 0 && <Perk>Live batches included</Perk>}
                  {course.plans.some((plan) => plan.certAvailable) && (
                    <Perk>Certificate of completion</Perk>
                  )}
                  <Perk>Downloadable materials</Perk>
                  <Perk>Learn at your own pace</Perk>
                </ul>
              </div>
            </div>

            {course.plans.length > 0 && !course.isFree && !activeEnrollment && !isComingSoon && (
              <div className="panel mt-6 p-6">
                <h3 className="text-sm font-semibold text-slate-900">Available plans</h3>
                <ul className="mt-4 space-y-3">
                  {course.plans.map((plan) => (
                    <li
                      key={plan.id}
                      className="flex items-center justify-between gap-3 rounded-panel border border-slate-200/80 bg-white px-4 py-3 transition-colors hover:border-brand-200"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {plan.planName}
                        </p>
                        {plan.certAvailable && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-emerald-600">
                            <Icon name="award" size={12} />
                            Certificate
                          </p>
                        )}
                      </div>
                      <Price value={plan.price} className="shrink-0 text-sm" />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {course.batches.length > 0 && (
              <div className="panel mt-6 p-6">
                <h3 className="text-sm font-semibold text-slate-900">Upcoming batches</h3>
                <ul className="mt-4 space-y-4">
                  {course.batches.map((batch) => (
                    <li key={batch.id} className="flex gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-soft bg-violet-50 text-violet-600">
                        <Icon name="calendar" size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{batch.name}</p>
                        <p className="text-xs text-slate-500">
                          {batch.slotTime}
                          {batch.startDate && (
                            <> &middot; {new Date(batch.startDate).toLocaleDateString()}</>
                          )}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Mobile sticky enroll bar — the CTA is never more than a thumb away */}
      <div className="sticky bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-500">{course.title}</p>
            {activeEnrollment ? (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600">
                <Icon name="check-circle" size={14} className="text-emerald-500" />
                Enrolled
              </span>
            ) : isComingSoon ? (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
                <Icon name="clock" size={14} className="text-amber-500" />
                Coming Soon
              </span>
            ) : (
              <Price value={lowestPrice} isFree={course.isFree} className="text-base" />
            )}
          </div>
          <button
            type="button"
            onClick={handleEnroll}
            disabled={isComingSoon && (subscribeNotification.isPending || isSubscribed)}
            className={`btn-primary shrink-0 px-5 py-2.5 ${
              isComingSoon && isSubscribed
                ? '!bg-emerald-600 !text-white'
                : isComingSoon
                ? '!bg-amber-600 !text-white'
                : ''
            }`}
          >
            {activeEnrollment
              ? 'Continue Learning'
              : isComingSoon
                ? subscribeNotification.isPending
                  ? 'Adding...'
                  : isSubscribed
                    ? "✓ You're on the list"
                    : 'Notify Me'
                : 'Enroll Now'}
          </button>
        </div>
      </div>

      <EnrollOtpModal
        open={isEnrollOpen}
        onClose={() => setIsEnrollOpen(false)}
        courseTitle={course.title}
        courseId={course.id}
      />
      <Modal open={isCheckoutOpen} onClose={() => setIsCheckoutOpen(false)} title="Complete your enrollment" maxWidth="max-w-6xl">
        <Checkout purchaseKind="course" purchaseSlug={course.slug} embedded onClose={() => setIsCheckoutOpen(false)} />
      </Modal>
    </>
  );
}

function SectionTitle({
  icon,
  title,
  meta,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  title: string;
  meta?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-lg font-semibold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-soft bg-brand-50 text-brand-600">
          <Icon name={icon} size={16} />
        </span>
        {title}
      </h2>
      {meta && <span className="shrink-0 text-xs text-slate-400">{meta}</span>}
    </div>
  );
}

function Perk({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <Icon name="check-circle" size={17} className="shrink-0 text-emerald-500" />
      {children}
    </li>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const LEVEL_ORDER: CourseModuleLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const LEVEL_STYLES: Record<CourseModuleLevel, string> = {
  Beginner: 'bg-emerald-50 text-emerald-700',
  Intermediate: 'bg-amber-50 text-amber-700',
  Advanced: 'bg-violet-50 text-violet-700',
};

function getSyllabusModules(syllabus: unknown): CourseSyllabusModule[] {
  if (
    typeof syllabus !== 'object' ||
    syllabus === null ||
    !('modules' in syllabus) ||
    !Array.isArray((syllabus as Record<string, unknown>).modules)
  ) {
    return [];
  }

  return ((syllabus as Record<string, unknown>).modules as unknown[]).filter(
    (module): module is CourseSyllabusModule =>
      typeof module === 'object' &&
      module !== null &&
      typeof (module as CourseSyllabusModule).title === 'string' &&
      LEVEL_ORDER.includes((module as CourseSyllabusModule).level),
  );
}

function groupModulesByLevel(
  modules: CourseSyllabusModule[],
): Array<{ level: CourseModuleLevel; modules: CourseSyllabusModule[] }> {
  return LEVEL_ORDER.map((level) => ({
    level,
    modules: modules.filter((module) => module.level === level),
  })).filter((group) => group.modules.length > 0);
}
