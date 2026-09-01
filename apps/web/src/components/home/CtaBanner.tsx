import { Scroll3D } from '@/components/motion/Scroll3D';
import { MagneticButton } from '@/components/motion/MagneticButton';
import { MouseParallax } from '@/components/motion/MouseParallax';
import { Icon } from '@/components/ui/Icon';

/**
 * Closing section — a soft orb, a few floating learning artefacts and a single
 * unambiguous call to action. CSS only: no WebGL needed this far down the page.
 */
export function CtaBanner() {
  return (
    <section className="section-pad">
      <div className="container-page">
        {/* The closing panel gets the strongest treatment on the page — it is
            the last thing the visitor sees before the footer. */}
        <Scroll3D preset="unfold" perspective={1000}>
          <div className="relative isolate overflow-hidden rounded-hero bg-gradient-brand px-6 py-16 text-center shadow-depth sm:px-14 sm:py-20">
            {/* Soft orb + light leaks */}
            <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-cyan-200/25 blur-3xl" />

            {/* A quiet echo of the hero's Learning Core — the visual story
                closing where it opened, not a literal shared 3D object. */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_24px_10px_rgba(255,255,255,0.5)]" />

            {/* Floating learning objects */}
            <MouseParallax strength={10} className="pointer-events-none absolute inset-0">
              <span className="absolute left-[8%] top-[18%] hidden h-14 w-14 rotate-[-10deg] rounded-panel border border-white/30 bg-white/15 backdrop-blur-sm sm:block" />
              <span className="absolute right-[10%] top-[24%] hidden h-12 w-12 rotate-12 rounded-full border border-white/30 bg-white/15 backdrop-blur-sm sm:block" />
              <span className="absolute bottom-[18%] left-[14%] hidden h-10 w-16 rounded-full border border-white/25 bg-white/10 backdrop-blur-sm lg:block" />
              <span className="absolute bottom-[22%] right-[13%] hidden h-14 w-14 rounded-panel border-4 border-white/25 lg:block" />
            </MouseParallax>

            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white backdrop-blur">
                <Icon name="sparkles" size={14} />
                Start today
              </span>

              <h2 className="mt-6 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">
                Ready to start learning today?
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-white/85">
                Explore the catalog, pick the course that matches your goals and get instant access
                to lessons, live batches and your certificate track.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <MagneticButton
                  to="/courses"
                  className="btn w-full bg-white px-7 py-3.5 text-sm font-semibold text-brand-700 shadow-[0_14px_32px_rgba(15,23,42,0.22)] transition-transform hover:-translate-y-0.5 sm:w-auto"
                >
                  Explore Courses
                  <span aria-hidden="true">→</span>
                </MagneticButton>
                <MagneticButton
                  to="/portal/login"
                  className="btn w-full border border-white/40 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 sm:w-auto"
                >
                  I already have an account
                </MagneticButton>
              </div>
            </div>
          </div>
        </Scroll3D>
      </div>
    </section>
  );
}
