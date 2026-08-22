import { Link } from 'react-router-dom';
import { Seo } from '@/components/ui/Seo';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/motion/Reveal';

export default function NotFound() {
  return (
    <>
      <Seo title="Page not found — Antony Online Courses" />

      <div className="relative isolate flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden bg-hero-light px-4 text-center">
        <div className="pointer-events-none absolute -left-20 top-20 h-72 w-72 rounded-full bg-brand-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 bottom-16 h-72 w-72 rounded-full bg-violet-200/20 blur-3xl" />

        <Reveal className="relative" scale>
          <p className="text-[6rem] font-extrabold leading-none tracking-tighter text-gradient-brand sm:text-[8rem]">
            404
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Page not found
          </h1>
          <p className="mx-auto mt-3 max-w-md leading-7 text-slate-500">
            The page you are looking for does not exist or has been moved.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/" className="btn-primary px-6 py-3">
              Go Home
              <Icon name="arrow-right" size={16} />
            </Link>
            <Link to="/courses" className="btn-secondary px-6 py-3">
              Browse Courses
            </Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}
