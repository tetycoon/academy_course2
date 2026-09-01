import type { MutableRefObject } from 'react';
import { ThreeCanvas } from '@/components/three/ThreeCanvas';
import { CyberneticLayer } from '@/components/three/CyberneticLayer';
import { SkillConnection } from '@/components/three/SkillConnection';
import { AchievementModule } from '@/components/three/AchievementModule';
import { CertificateReveal } from '@/components/three/CertificateReveal';
import { SceneLighting } from '@/components/three/SceneLighting';
import { ParticleField } from '@/components/three/ParticleField';
import { CYBERNETIC_ANCHORS, STATE_FOUR_WINDOW } from '@/components/three/hero-transformation';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';

interface HeroSceneProps {
  progressRef: MutableRefObject<number>;
  /** False once the hero has scrolled well out of view — halts the R3F
   *  render loop (and every useFrame below) without unmounting the canvas,
   *  so it stops competing for frame budget with the rest of the page. */
  active?: boolean;
}

/**
 * Home hero — the brain-based Human → Technology → Skill transformation
 * (see `Antony_Human_Technology_Skill_3D_Scroll_Master_Spec.md`). Lazily
 * imported; never in the initial bundle.
 *
 * IMPLEMENTATION STATUS: all five states are built (see
 * `MAX_IMPLEMENTED_PROGRESS` in `hero-transformation.ts`, enforced in
 * `Hero.tsx` — the hero's own scroll range is now fully implemented). State 5
 * adds the certificate reveal, gated to `STATE_FIVE_WINDOW`, strictly past
 * the approved State 4 ceiling, so scrolling to that ceiling still
 * reproduces the approved State 4 frame unchanged. The wider page-level
 * scroll choreography connecting the hero to the rest of the homepage is a
 * separate piece of work, not started here.
 *
 * The brain image itself is a separate, untouched HTML layer (`BrainAnchor`)
 * composited underneath by `Hero.tsx` — this canvas is transparent and only
 * ever adds technology on top of it.
 *
 * `LearningModule3D` is deliberately NOT mounted here: it travels toward
 * `CYBERNETIC_ANCHORS.temple`, a fraction tuned for the old boxed square
 * panel layout. Against the current full-bleed video it landed over the
 * headline text (confirmed via a live screenshot) instead of near the brain.
 * Re-add once there's a real anchor point for the new full-bleed composition.
 */
export default function HeroScene({ progressRef, active = true }: HeroSceneProps) {
  const { tier } = useDeviceCapabilities();

  return (
    <ThreeCanvas className="h-full w-full" cameraZ={5.4} fov={40} frameloop={active ? 'always' : 'never'}>
      <SceneLighting progressRef={progressRef} />
      <CyberneticLayer progressRef={progressRef} />
      {tier === 'high' && (
        <>
          <SkillConnection
            progressRef={progressRef}
            from={CYBERNETIC_ANCHORS.temple}
            to={CYBERNETIC_ANCHORS.neck}
            activateAt={0.3}
            color="#06b6d4"
          />
          {/* State 4's second connection — gated to STATE_FOUR_WINDOW so it
              never appears before the approved State 3 ceiling. */}
          <SkillConnection
            progressRef={progressRef}
            from={CYBERNETIC_ANCHORS.ear}
            to={CYBERNETIC_ANCHORS.shoulder}
            activateAt={STATE_FOUR_WINDOW.start}
            color="#2563eb"
          />
        </>
      )}
      <AchievementModule progressRef={progressRef} />
      {/* State 5 — the certificate, the emotional completion of the journey. */}
      <CertificateReveal progressRef={progressRef} />
      {/* Particle count is intentionally unchanged from State 3 — it isn't
          progress-gated, so raising it here would also alter States 1–4. */}
      <ParticleField count={tier === 'high' ? 55 : 24} spread={2.6} color="#93c5fd" size={0.03} opacity={0.32} />
    </ThreeCanvas>
  );
}
