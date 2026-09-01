/**
 * Shared timeline + anchor data for the Human → Technology hero
 * (see `Antony_Human_Technology_Skill_3D_Scroll_Master_Spec.md`).
 *
 * One normalized scroll progress (0–1, across the hero section's own scroll
 * range) drives every layer here, instead of each component running its own
 * scroll math (spec section 60).
 */

/** progress → how much technology is visible, per the spec's timeline (section 39). */
const TECH_KEYFRAMES: Array<[progress: number, techRatio: number]> = [
  [0, 0.05],
  [0.1, 0.1],
  [0.25, 0.2],
  [0.4, 0.3],
  [0.55, 0.35],
  [0.7, 0.5],
  [0.82, 0.5],
  [1, 0.5],
];

export function technologyRatio(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  for (let i = 1; i < TECH_KEYFRAMES.length; i += 1) {
    const [p0, t0] = TECH_KEYFRAMES[i - 1];
    const [p1, t1] = TECH_KEYFRAMES[i];
    if (p <= p1) {
      const local = p1 === p0 ? 0 : (p - p0) / (p1 - p0);
      return t0 + (t1 - t0) * local;
    }
  }
  return TECH_KEYFRAMES[TECH_KEYFRAMES.length - 1][1];
}

/** Named progress checkpoints — the five approved visual states (spec section 80). */
export const HERO_STATE_PROGRESS = {
  human: 0,
  discover: 0.25,
  learn: 0.4,
  build: 0.7,
  achieve: 0.82,
} as const;

/**
 * Implementation ceiling. Approved so far — the complete brain-based 5-state
 * plan, all confined to the hero section's own internal scroll range:
 *   State 1 — clean/resting brain
 *   State 2 — ~20% cybernetic (temple/ear/neck/shoulder assembling)
 *   State 3 — ~50% cybernetic, all five anchors engaged, learning modules
 *             connecting, subtle neural/energy connections
 *   State 4 — advanced/denser cybernetic detail at the SAME five anchors
 *             (no new anchors, no ratio increase past State 3's ~50% —
 *             density and sophistication only), a second energy connection,
 *             and the restrained achievement accent
 *   State 5 — the cybernetic elements settle (no further density added),
 *             the achievement accent resolves to its final brightness, and
 *             the certificate emerges from the same neural nexus point
 * This is the hero's natural maximum (1.0) — the five states are complete.
 * The wider page-level scroll choreography connecting the hero to the rest
 * of the homepage (spec's Discover/Learn/Practice/Build/Achieve/Certificate/
 * FinalCTA sections) is a separate, not-yet-started piece of work.
 */
export const MAX_IMPLEMENTED_PROGRESS = 1.0;

/**
 * State 4's "densify" window — everything gated to this window is strictly
 * new detail layered on top of the already-approved State 3 render (which
 * stops at `HERO_STATE_PROGRESS.build` = 0.7). Nothing in this window may
 * activate before 0.7, so scrolling to exactly 0.7 still reproduces the
 * approved State 3 frame unchanged.
 */
export const STATE_FOUR_WINDOW = { start: 0.72, end: 0.86 } as const;

/**
 * State 5's certificate-reveal window — strictly past State 4's approved
 * range, so scrolling to 0.9 still reproduces the approved State 4 frame
 * unchanged. No new cybernetic density is added here; only the achievement
 * accent resolving and the certificate emerging.
 */
export const STATE_FIVE_WINDOW = { start: 0.9, end: 1.0 } as const;

export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

/** Local 0–1 progress for a component that only animates within a slice of the overall timeline. */
export function localProgress(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= start ? 1 : 0;
  return Math.min(1, Math.max(0, (progress - start) / (end - start)));
}

export interface FrameAnchor {
  /** Normalized position within the hero image's frame: 0–1 left→right / top→bottom. */
  xFrac: number;
  yFrac: number;
  /** Progress at which this anchor starts appearing. */
  activateAt: number;
  /** Progress at which the anchor's approach animation finishes locking in. */
  lockAt: number;
}

/**
 * Cybernetic anchor points around the brain visual (spec sections 11, 15, 22).
 * Key names (temple/ear/neck/shoulder/upperArm) are carried over from the
 * earlier human-portrait version of this hero for continuity with the rest
 * of the codebase — they no longer refer to literal anatomy, just five
 * top-to-bottom landing points.
 *
 * STALE — tuned against the OLD static `hero-brain.png` image (deleted), a
 * single fixed camera angle, by reproducing the browser's `object-fit: cover`
 * centre-crop for the hero's square (desktop) breakpoint and placing each
 * anchor on the brain's organic hemisphere and stem. `BrainAnchor` now renders
 * a video (`hero-brain-scroll.mp4`) with its own independent camera zoom/
 * rotation over time, so these fixed fractions are very likely no longer
 * landing on the brain consistently across the timeline. Left as-is per
 * explicit instruction not to modify `CyberneticLayer` — needs a fresh
 * tuning pass (or a different alignment strategy entirely, since a moving
 * camera can't be matched by static fractions the way a still image could)
 * before the cybernetic clusters can be trusted to look attached again.
 */
export const CYBERNETIC_ANCHORS: Record<string, FrameAnchor> = {
  temple: { xFrac: 0.185, yFrac: 0.24, activateAt: 0, lockAt: 0.12 },
  ear: { xFrac: 0.38, yFrac: 0.33, activateAt: 0, lockAt: 0.14 },
  neck: { xFrac: 0.275, yFrac: 0.53, activateAt: 0.12, lockAt: 0.25 },
  shoulder: { xFrac: 0.35, yFrac: 0.66, activateAt: 0.18, lockAt: 0.32 },
  upperArm: { xFrac: 0.53, yFrac: 0.85, activateAt: 0.45, lockAt: 0.62 },
};
