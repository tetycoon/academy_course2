import { ThreeSceneFallback } from './ThreeSceneFallback';

/**
 * CSS stand-ins for each 3D scene.
 *
 * These are the first thing painted on every device and the permanent
 * experience on low-capability devices, data-saver connections and for
 * reduced-motion users. They deliberately mirror the composition of the
 * WebGL scene so the cross-fade is unobtrusive.
 */

/**
 * Home hero: the learner on a lit plinth, drawn in CSS.
 *
 * Mirrors the 3D character's silhouette — cap, head, torso, raised waving arm —
 * so the cross-fade to WebGL is unobtrusive, and stands on its own as the
 * permanent visual for low-capability devices.
 */
export function HeroStaticVisual() {
  return (
    <ThreeSceneFallback>
      <div className="absolute inset-0">
        {/* Plinth */}
        <div className="absolute bottom-[13%] left-1/2 h-8 w-[44%] -translate-x-1/2 rounded-[50%] bg-brand-400/30 blur-2xl" />
        <div className="absolute bottom-[14%] left-1/2 h-3.5 w-[34%] -translate-x-1/2 rounded-[50%] border border-brand-300/50 bg-white/80" />

        {/* Halo behind the head */}
        <div className="absolute left-1/2 top-[16%] h-32 w-32 -translate-x-1/2 rounded-full bg-brand-200/40 blur-2xl" />

        {/* ---- Character ---- */}
        <div className="absolute bottom-[16%] left-1/2 flex w-[30%] min-w-[9rem] -translate-x-1/2 flex-col items-center">
          {/* Cap */}
          <div className="relative z-10 -mb-2 flex flex-col items-center">
            <div className="h-2 w-[86%] rounded-sm bg-slate-800 shadow-lift" />
            <div className="h-3 w-[52%] rounded-b-md bg-slate-800" />
            <span className="absolute -right-1 top-1.5 h-6 w-1 origin-top rotate-12 rounded-full bg-amber-400" />
            <span className="absolute -right-2 top-6 h-2.5 w-2.5 rounded-full bg-amber-400" />
          </div>

          {/* Head */}
          <div className="relative h-[3.4rem] w-[3.4rem] rounded-full bg-[#f3d3b5] shadow-soft">
            <span className="absolute left-1/2 top-0 h-[45%] w-full -translate-x-1/2 rounded-t-full bg-[#2b3446]" />
            <span className="absolute left-[28%] top-[52%] h-1.5 w-1.5 rounded-full bg-slate-800" />
            <span className="absolute right-[28%] top-[52%] h-1.5 w-1.5 rounded-full bg-slate-800" />
            <span className="absolute bottom-[22%] left-1/2 h-1.5 w-4 -translate-x-1/2 rounded-b-full border-b-2 border-[#c2725e]" />
          </div>

          {/* Torso + arms */}
          <div className="relative mt-1 h-[4.2rem] w-[4.4rem] rounded-t-[1.4rem] rounded-b-lg bg-brand-600 shadow-lift">
            <span className="absolute left-1/2 top-2 h-full w-1 -translate-x-1/2 bg-brand-700/60" />
            <span className="absolute left-[18%] top-1 h-[80%] w-1.5 rotate-6 rounded bg-violet-500" />
            <span className="absolute right-[18%] top-1 h-[80%] w-1.5 -rotate-6 rounded bg-violet-500" />
            {/* Raised waving arm */}
            <span className="absolute -right-4 -top-5 h-9 w-2.5 rotate-[24deg] rounded-full bg-brand-600" />
            <span className="absolute -right-5 -top-7 h-3 w-3 rounded-full bg-[#f3d3b5]" />
            {/* Resting arm */}
            <span className="absolute -left-3 top-2 h-9 w-2.5 -rotate-6 rounded-full bg-brand-600" />
            <span className="absolute -left-4 top-10 h-3 w-3 rounded-full bg-[#f3d3b5]" />
          </div>

          {/* Legs */}
          <div className="flex gap-1.5">
            <span className="h-7 w-3 rounded-b-md bg-slate-700" />
            <span className="h-7 w-3 rounded-b-md bg-slate-700" />
          </div>
        </div>

        {/* Orbiting artefacts */}
        <div className="absolute left-[12%] top-[30%] h-12 w-12 rounded-panel bg-white shadow-lift [transform:rotate(-8deg)]" />
        <div className="absolute right-[11%] top-[26%] h-12 w-12 rotate-12 rounded-panel bg-gradient-to-br from-violet-100 to-violet-200 shadow-lift" />
        <div className="absolute bottom-[36%] left-[15%] h-9 w-14 rounded-full bg-gradient-to-br from-cyan-100 to-cyan-200 shadow-soft" />
        <div className="absolute bottom-[34%] right-[14%] h-12 w-12 rounded-full border-[6px] border-pink-200 bg-white/60 shadow-soft" />
        <div className="absolute left-1/2 top-[6%] h-11 w-16 -translate-x-1/2 rounded-card bg-white shadow-lift" />
      </div>
    </ThreeSceneFallback>
  );
}

/** Course detail: a single floating course screen on a plinth. */
export function CourseStaticVisual({ accentClass = 'bg-brand-500' }: { accentClass?: string }) {
  return (
    <ThreeSceneFallback>
      <div className="absolute inset-0 [perspective:1100px]">
        <div className="absolute bottom-[18%] left-1/2 h-7 w-[42%] -translate-x-1/2 rounded-[50%] bg-brand-400/25 blur-2xl" />
        <div className="absolute left-1/2 top-1/2 h-[42%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-slate-200 bg-white shadow-depth [transform:translate(-50%,-50%)_rotateX(6deg)_rotateY(-11deg)]">
          <div className={`m-4 h-2.5 w-3/5 rounded-full ${accentClass}`} />
          <div className="mx-4 mt-2.5 h-1.5 w-2/5 rounded-full bg-violet-300" />
          <div className="mx-4 mt-2 h-1.5 w-1/3 rounded-full bg-slate-200" />
          <div className="mx-4 mt-5 h-2 w-4/5 rounded-full bg-slate-100">
            <div className="h-2 w-1/2 rounded-full bg-cyan-400" />
          </div>
        </div>
        <div className="absolute left-[12%] top-[26%] h-10 w-10 rounded-panel bg-white shadow-lift" />
        <div className="absolute right-[11%] top-[30%] h-11 w-11 rounded-full border-[6px] border-pink-200 bg-white/70 shadow-soft" />
      </div>
    </ThreeSceneFallback>
  );
}

/** Certificate: framed gold-edged document on a violet-lit plinth. */
export function CertificateStaticVisual({ muted = false }: { muted?: boolean }) {
  const frame = muted ? 'border-slate-300' : 'border-[#c9a227]';
  const seal = muted ? 'bg-slate-300' : 'bg-[#c9a227]';

  return (
    <ThreeSceneFallback>
      <div className="absolute inset-0">
        <div className="absolute bottom-[15%] left-1/2 h-7 w-[44%] -translate-x-1/2 rounded-[50%] bg-violet-400/25 blur-2xl" />
        <div
          className={`absolute left-1/2 top-1/2 h-[52%] w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-card border-4 ${frame} bg-white p-4 shadow-depth`}
        >
          <div className="mx-auto h-2 w-3/5 rounded-full bg-slate-800/80" />
          <div className="mx-auto mt-2 h-1.5 w-1/3 rounded-full bg-slate-300" />
          <div className="mx-auto mt-4 h-2.5 w-4/5 rounded-full bg-brand-500/80" />
          <div className="mx-auto mt-3 h-px w-1/2 bg-slate-200" />
          <div className="mx-auto mt-3 h-1.5 w-2/5 rounded-full bg-violet-300" />
          <div className="mt-5 flex items-end justify-between">
            <div className="h-1 w-1/4 rounded-full bg-slate-200" />
            <div className={`h-8 w-8 rounded-full ${seal}`} />
            <div className="h-1 w-1/4 rounded-full bg-slate-200" />
          </div>
        </div>
      </div>
    </ThreeSceneFallback>
  );
}

/** Login: stacked books with a knowledge orb. */
export function LoginStaticVisual() {
  return (
    <ThreeSceneFallback>
      <div className="absolute inset-0">
        <div className="absolute bottom-[24%] left-1/2 h-6 w-[38%] -translate-x-1/2 rounded-[50%] bg-violet-400/25 blur-2xl" />
        <div className="absolute bottom-[28%] left-1/2 w-[46%] -translate-x-1/2 space-y-1.5">
          <div className="mx-auto h-4 w-[86%] rounded-soft bg-cyan-400/80 shadow-soft" />
          <div className="mx-auto h-4 w-[94%] rounded-soft bg-violet-500/80 shadow-soft" />
          <div className="mx-auto h-4 w-full rounded-soft bg-brand-600/85 shadow-lift" />
        </div>
        <div className="absolute left-1/2 top-[34%] h-14 w-14 -translate-x-1/2 rounded-full bg-gradient-to-br from-white to-brand-200 shadow-glow-blue" />
        <div className="absolute left-[16%] top-[28%] h-10 w-10 -rotate-6 rounded-panel bg-white shadow-lift" />
        <div className="absolute right-[15%] top-[32%] h-10 w-10 rounded-full border-[6px] border-pink-200 bg-white/70 shadow-soft" />
      </div>
    </ThreeSceneFallback>
  );
}
