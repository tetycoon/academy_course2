import { ThreeSceneFallback } from './ThreeSceneFallback';
import { CYBERNETIC_ANCHORS } from './hero-transformation';

/**
 * CSS stand-ins for each 3D scene.
 *
 * These are the first thing painted on every device and the permanent
 * experience on low-capability devices, data-saver connections and for
 * reduced-motion users. They deliberately mirror the composition of the
 * WebGL scene so the cross-fade is unobtrusive.
 */

/** Same neural-nexus point `AchievementModule`/`CertificateReveal` emerge from — kept in sync manually since this fallback never touches the WebGL layer's own constant. */
const NEXUS_POINT = { xFrac: 0.41, yFrac: 0.42 };

/**
 * Home hero — the static twin of the full five-state journey, drawn in CSS.
 *
 * The brain image (`BrainAnchor`) is a separate HTML layer rendered
 * underneath this one regardless of device tier, so this fallback only needs
 * to supply: the small cybernetic accents at the same temple/ear/neck anchors
 * the WebGL layer uses, plus a tiny static certificate hint at the same
 * neural-nexus point the real reveal emerges from — so devices that never
 * see the animated journey still get the "brain → technology → certificate"
 * story in one frame (spec section 23). Never a dot-cloud, sphere or orb.
 */
export function HeroStaticVisual() {
  const anchors = Object.values(CYBERNETIC_ANCHORS).slice(0, 3);

  return (
    <ThreeSceneFallback>
      <div className="absolute inset-0">
        {/* Soft ambient glow, concentrated where the technology gathers */}
        <div className="absolute right-[18%] top-[22%] h-40 w-40 rounded-full bg-cyan-300/25 blur-3xl" />

        {/* Small emissive accents at the same anchor points the WebGL layer uses */}
        {anchors.map((anchor, index) => (
          <span
            key={index}
            className="absolute h-2.5 w-2.5 animate-pulse rounded-full bg-brand-500/80"
            style={{
              top: `${anchor.yFrac * 100}%`,
              left: `${anchor.xFrac * 100}%`,
              transform: 'translate(-50%, -50%)',
              boxShadow: '0 0 10px rgba(37,99,235,0.55)',
              animationDelay: `${index * 0.4}s`,
            }}
          />
        ))}

        {/* Tiny static certificate hint at the neural nexus — a restrained
            nod to the journey's end, not a competing focal point. */}
        <div
          className="absolute h-6 w-8 rounded-[3px] border border-cyan-400/70 bg-white/90 shadow-[0_0_10px_rgba(6,182,212,0.35)]"
          style={{
            top: `${NEXUS_POINT.yFrac * 100}%`,
            left: `${NEXUS_POINT.xFrac * 100}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <span className="absolute right-0.5 top-0.5 h-1 w-1 rounded-full bg-violet-500/80" />
        </div>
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

