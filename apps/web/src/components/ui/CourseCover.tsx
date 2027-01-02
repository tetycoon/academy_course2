import type { ReactElement } from 'react';

/**
 * The designed course cover: a deep navy panel with a yellow icon tile, a
 * heavy two-tone title and a one-line tagline. Shown for any course that has
 * no uploaded banner image.
 *
 * Sizes use container-query units (cqw) so the artwork scales with the card
 * exactly like an image would, on every screen width.
 */

type CoverIcon = 'clapper' | 'megaphone' | 'camera' | 'chat' | 'wallet' | 'sprout' | 'spark';

interface CoverDesign {
  /** One entry per line. Wrap a word in *asterisks* to paint it yellow. */
  lines: string[];
  tagline: string;
  icon: CoverIcon;
}

/** Hand-set covers, keyed by course slug. */
const COVERS: Record<string, CoverDesign> = {
  'advance-ai-filmmaking-mastery-video-editing': {
    lines: ['*Advanced*', 'AI Filmmaking Mastery', '& Video Editing'],
    tagline: 'Make cinematic films with AI, then edit them like a pro.',
    icon: 'clapper',
  },
  'ai-powered-digital-marketing': {
    lines: ['*AI-Powered*', 'Digital Marketing'],
    tagline: 'Plan campaigns, write ads and find customers with AI.',
    icon: 'megaphone',
  },
  'content-creation-with-ai': {
    lines: ['*AI* Content', 'Creation'],
    tagline: 'Make posts, reels and videos with AI.',
    icon: 'camera',
  },
  'prompt-engineering': {
    lines: ['*Prompt*', 'Engineering'],
    tagline: 'Talk to AI the right way. Get better answers every time.',
    icon: 'chat',
  },
  'ai-financial-management': {
    lines: ['*AI* Financial', 'Management'],
    tagline: 'Track, plan and manage your money smarter with AI.',
    icon: 'wallet',
  },
  'generate-passive-income-with-ai': {
    lines: ['Generate Passive', 'Income with *AI*'],
    tagline: 'Build digital products with AI that sell again and again.',
    icon: 'sprout',
  },
};

/** A cover for a course without a hand-set design: first word in yellow. */
function autoDesign(title: string, description?: string | null): CoverDesign {
  const [first, ...rest] = title.trim().split(/\s+/);
  const tagline = (description ?? '').split(/(?<=[.!?])\s/)[0] ?? '';
  return {
    lines: rest.length ? [`*${first}*`, rest.join(' ')] : [`*${first}*`],
    tagline: tagline.length > 70 ? `${tagline.slice(0, 67).trimEnd()}…` : tagline,
    icon: 'spark',
  };
}

const ICON_PATHS: Record<CoverIcon, ReactElement> = {
  clapper: (
    <>
      <rect x="3.5" y="9" width="17" height="11" rx="2" />
      <path d="M3.5 9l1-4.2 15.6 0 .4 4.2" />
      <path d="M8.5 4.8L10 9M13.5 4.8L15 9" />
      <path d="M8 14.5h8" />
    </>
  ),
  megaphone: (
    <>
      <path d="M4 10v4a1 1 0 001 1h2l5 4V5L7 9H5a1 1 0 00-1 1z" />
      <path d="M16 9.5a3.5 3.5 0 010 5M18.5 7a7 7 0 010 10" />
    </>
  ),
  camera: (
    <>
      <rect x="3" y="7" width="12.5" height="10" rx="2" />
      <path d="M15.5 10.5L21 7.5v9l-5.5-3" />
    </>
  ),
  chat: (
    <>
      <path d="M20 12a7.5 7.5 0 01-11 6.6L4 20l1.4-4.6A7.5 7.5 0 1120 12z" />
      <path d="M9 10.5h6M9 13.5h4" />
    </>
  ),
  wallet: (
    <>
      <rect x="3.5" y="6.5" width="17" height="13" rx="2" />
      <path d="M3.5 10h17M15.5 14.5h2" />
      <path d="M6.5 6.5L14 3.5l1.5 3" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-9" />
      <path d="M12 12c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6z" />
      <path d="M12 14c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6z" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" />
    </>
  ),
};

/** The title's dark rim and drop shadow, as on the printed artwork. */
const TITLE_SHADOW =
  '0 0.18cqw 0 #0a1030, 0 -0.18cqw 0 #0a1030, 0.18cqw 0 0 #0a1030, -0.18cqw 0 0 #0a1030, 0 0.9cqw 1.6cqw rgba(3,6,24,0.55)';

function renderLine(line: string) {
  return line.split(/(\*[^*]+\*)/).map((part, index) =>
    part.startsWith('*') && part.endsWith('*') ? (
      <span key={index} className="text-[#FFD43B]">
        {part.slice(1, -1)}
      </span>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

interface CourseCoverProps {
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
}

export function CourseCover({ slug, title, description, category }: CourseCoverProps) {
  const design = COVERS[slug] ?? autoDesign(title, description);
  const threeLines = design.lines.length > 2;
  const kicker = category?.match(/\bAI\b/) ? 'AI' : (category ?? 'Course').split(/\s/)[0];

  return (
    <div
      aria-hidden
      className="relative h-full w-full overflow-hidden bg-[#19224f] [container-type:inline-size]"
    >
      {/* Depth: a soft light in the middle fading to deep navy at the rim. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_90%_at_50%_45%,#26336f_0%,#1b2555_55%,#121a42_100%)]" />

      {/* Faint concentric rings behind the title. */}
      <svg
        className="absolute left-1/2 top-1/2 h-[190%] -translate-x-1/2 -translate-y-1/2 text-white/[0.06]"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
      >
        <circle cx="100" cy="100" r="34" />
        <circle cx="100" cy="100" r="54" />
        <circle cx="100" cy="100" r="74" />
        <circle cx="100" cy="100" r="94" />
      </svg>

      {/* Brand line across the top; the card's pills sit over its ends. */}
      <p className="absolute inset-x-0 top-[5.6cqw] whitespace-nowrap text-center text-[1.35cqw] font-bold uppercase tracking-[0.18em] text-white/85">
        {kicker} · Tycoon Academy · Online Course
      </p>

      <div
        className={`relative flex h-full flex-col items-center justify-center px-[5cqw] text-center ${
          threeLines ? 'pt-[6.5cqw]' : 'pt-[7.5cqw]'
        } pb-[3cqw]`}
      >
        <span className="flex h-[7.4cqw] w-[7.4cqw] items-center justify-center rounded-[1.6cqw] bg-[#FACC15] shadow-[0_0.6cqw_1.6cqw_rgba(250,204,21,0.35)]">
          <svg
            viewBox="0 0 24 24"
            className="h-[4.2cqw] w-[4.2cqw] text-[#1b2555]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {ICON_PATHS[design.icon]}
          </svg>
        </span>

        <h4
          className={`mt-[2.6cqw] font-extrabold leading-[1.04] tracking-[-0.055em] text-white ${
            threeLines ? 'text-[7cqw]' : 'text-[8.4cqw]'
          }`}
          style={{ textShadow: TITLE_SHADOW }}
        >
          {design.lines.map((line, index) => (
            <span key={index} className="block whitespace-nowrap">
              {renderLine(line)}
            </span>
          ))}
        </h4>

        {design.tagline && (
          <p className="mt-[2.6cqw] line-clamp-1 text-[2.2cqw] font-normal tracking-[0.02em] text-white/80">
            {design.tagline}
          </p>
        )}
      </div>
    </div>
  );
}
