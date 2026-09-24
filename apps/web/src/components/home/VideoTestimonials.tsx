import { useCallback, useEffect, useRef, useState } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Icon } from '@/components/ui/Icon';

export interface VideoTestimonialItem {
  id: string;
  name: string;
  classType: 'AI Masterclass' | 'Claude Masterclass';
  videoPath: string;
  thumbnail?: string;
}

export const VIDEO_TESTIMONIALS: VideoTestimonialItem[] = [
  // AI Masterclass
  {
    id: 'video-balan',
    name: 'Balan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/balan.mp4',
  },
  {
    id: 'video-gokulapriyan',
    name: 'Gokulapriyan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/Gokulapriyan.mp4',
  },
  {
    id: 'video-karthick',
    name: 'Karthick',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/karthick.mp4',
  },
  {
    id: 'video-ranjithkumar-sambath',
    name: 'Ranjithkumar Sambath',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/Ranjithkumar Sambath.mp4',
  },
  {
    id: 'video-sheridian',
    name: 'Sheridian',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sheridian.mp4',
  },
  {
    id: 'video-sivarama-krishnan',
    name: 'Sivarama Krishnan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sivarama krishnan.mp4',
  },
  {
    id: 'video-sree',
    name: 'Sree',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sree_testimonial.mp4',
  },
  // Claude Masterclass
  {
    id: 'video-aneetha-subramaniam',
    name: 'Aneetha Subramaniam',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/aneetha subramaniam.mp4',
  },
  {
    id: 'video-ebinesar',
    name: 'Ebinesar',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/ebinesar testimonial.mp4',
  },
  {
    id: 'video-saravanan',
    name: 'Saravanan',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/saravanan.mp4',
  },
  {
    id: 'video-zufiya',
    name: 'Zufiya',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/zufiya.mp4',
  },
];

// Configurable video base URL (e.g. from Cloudflare R2 or CDN). Empty string if unset.
const VIDEO_BASE_URL =
  (import.meta.env.VITE_TESTIMONIAL_VIDEO_BASE_URL as string | undefined)?.trim() ?? '';

// Configurable poster/thumbnail endpoint if custom thumbnails are hosted
const THUMBNAIL_BASE_URL =
  (import.meta.env.VITE_TESTIMONIAL_THUMBNAIL_BASE_URL as string | undefined)?.trim() ?? '';

// Seamless continuous marquee requires 2 identical sets of items
const MARQUEE_ITEMS: VideoTestimonialItem[] = [
  ...VIDEO_TESTIMONIALS,
  ...VIDEO_TESTIMONIALS,
];

interface VideoCardProps {
  item: VideoTestimonialItem;
  cardKey: string;
  onPlay: (video: HTMLVideoElement, key: string) => void;
  onPause: () => void;
}

function VideoCard({ item, cardKey, onPlay, onPause }: VideoCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const hasVideoSource = Boolean(VIDEO_BASE_URL);
  const videoSrc = hasVideoSource
    ? `${VIDEO_BASE_URL.replace(/\/$/, '')}/${encodeURI(item.videoPath)}`
    : null;

  const posterSrc = item.thumbnail
    ? THUMBNAIL_BASE_URL
      ? `${THUMBNAIL_BASE_URL.replace(/\/$/, '')}/${encodeURI(item.thumbnail)}`
      : item.thumbnail
    : undefined;

  const handlePlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  };

  const handleVideoPlay = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    setHasStarted(true);
    onPlay(e.currentTarget, cardKey);
  };

  const handleVideoPause = () => {
    onPause();
  };

  return (
    <figure className="card-glass relative flex h-full flex-col justify-between overflow-hidden rounded-xl p-2.5 sm:p-3 shadow-soft transition-all duration-200 hover:shadow-lift hover:border-brand-300">
      {/* Portrait Video Area (9:16 aspect ratio) */}
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-lg bg-gradient-to-b from-slate-900 via-slate-800 to-brand-950 shadow-inner">
        {videoSrc ? (
          <video
            ref={videoRef}
            src={videoSrc}
            poster={posterSrc}
            controls={hasStarted}
            playsInline
            preload="none"
            onPlay={handleVideoPlay}
            onPause={handleVideoPause}
            onEnded={handleVideoPause}
            className="h-full w-full object-cover"
            aria-label={`Video testimonial from ${item.name}`}
          />
        ) : null}

        {/* Branded Portrait Placeholder & Play Button Overlay (shown initially until user plays) */}
        {(!hasStarted || !videoSrc) && (
          <div
            className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-between bg-gradient-to-b from-slate-950/45 via-slate-900/35 to-slate-950/85 p-3 text-center select-none"
            onClick={handlePlayClick}
            aria-label={`Play video testimonial from ${item.name}`}
          >
            {/* Top pill badge */}
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-slate-200 backdrop-blur-xs">
                <Icon name="video" size={9} className="text-brand-400" />
                Live Feedback
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-white/60">
                1080 &times; 1920
              </span>
            </div>

            {/* Centered Play Button Affordance */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-brand-500/90 text-white shadow-glow transition-transform duration-200 group-hover:scale-110 active:scale-95"
                aria-label={`Play video for ${item.name}`}
              >
                <Icon name="play" size={18} className="ml-0.5" />
              </button>
              <span className="mt-2 text-[11px] font-semibold tracking-wide text-white drop-shadow">
                {hasVideoSource ? 'Watch Testimonial' : 'Video coming soon'}
              </span>
            </div>

            {/* Bottom subtitle watermark */}
            <div className="w-full text-center">
              <span className="text-[10px] font-medium text-slate-300/80 truncate block">
                {item.classType}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Participant Name and Class Type */}
      <figcaption className="mt-2.5 border-t border-slate-100 pt-2">
        <h3 className="truncate text-xs sm:text-sm font-semibold text-slate-900">
          {item.name}
        </h3>
        <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.classType}</p>
      </figcaption>
    </figure>
  );
}

export function VideoTestimonials() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [isPlayingAny, setIsPlayingAny] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1152);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  // Measure container and window width for responsive card width calculations
  useEffect(() => {
    const updateDimensions = () => {
      setWindowWidth(window.innerWidth);
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      }
    };
    updateDimensions();
    window.addEventListener('resize', updateDimensions);

    let observer: ResizeObserver | null = null;
    if (containerRef.current) {
      observer = new ResizeObserver(() => {
        if (containerRef.current) {
          setContainerWidth(containerRef.current.clientWidth);
        }
      });
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateDimensions);
      observer?.disconnect();
    };
  }, []);

  // Responsive card calculations:
  // Desktop (>=1024px): exactly 5 cards visible simultaneously spanning 100% of container width
  // Tablet (768px-1023px): exactly 3 cards visible simultaneously
  // Mobile (<768px): ~1-2 cards visible simultaneously (~1.6 cards)
  const safeContainerWidth = containerWidth > 0 ? containerWidth : 1152;
  const gap = windowWidth < 768 ? 12 : 16;
  let cardWidth = 216;

  if (windowWidth >= 1024) {
    // 5 cards + 4 gaps = 100% container width exactly
    cardWidth = Math.max(160, (safeContainerWidth - 4 * gap) / 5);
  } else if (windowWidth >= 768) {
    // 3 cards + 2 gaps = 100% container width exactly
    cardWidth = Math.max(180, (safeContainerWidth - 2 * gap) / 3);
  } else {
    // Mobile: ~1.6 cards visible
    cardWidth = Math.max(160, (safeContainerWidth - gap) / 1.6);
  }

  // Playback management: only 1 video plays at a time
  const handlePlay = useCallback((video: HTMLVideoElement) => {
    if (activeVideoRef.current && activeVideoRef.current !== video) {
      activeVideoRef.current.pause();
    }
    activeVideoRef.current = video;
    setIsPlayingAny(true);
  }, []);

  const handlePause = useCallback(() => {
    setIsPlayingAny(false);
  }, []);

  const isPaused = isHovered || isPlayingAny;

  return (
    <section
      className="section-pad overflow-hidden border-t border-slate-200/50 bg-slate-50/60"
      aria-label="Participant Video Testimonials"
    >
      <div className="container-page">
        <SectionHeading
          eyebrow="Video Testimonials"
          title="What Our Participants Say"
          subtitle="Real experiences shared by participants from our AI and Claude Masterclasses."
        />

        {/* Marquee Viewport Container */}
        <div
          ref={containerRef}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="relative mx-auto mt-8 w-full max-w-7xl overflow-hidden py-4 select-none"
        >
          {/* Subtle edge fade overlays for smooth visual entry/exit */}
          <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-6 sm:w-10 bg-gradient-to-r from-slate-50/90 to-transparent" />
          <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-6 sm:w-10 bg-gradient-to-l from-slate-50/90 to-transparent" />

          {/* Continuous linear RIGHT -> LEFT marquee track */}
          <div
            className="flex items-stretch w-max will-change-transform"
            style={{
              animation: 'video-marquee 44s linear infinite',
              animationPlayState: isPaused ? 'paused' : 'running',
            }}
          >
            {MARQUEE_ITEMS.map((item, index) => {
              const cardKey = `${item.id}-${index}`;
              return (
                <div
                  key={cardKey}
                  style={{
                    width: `${cardWidth}px`,
                    marginRight: `${gap}px`,
                    flexShrink: 0,
                  }}
                  className="transition-transform duration-200 hover:scale-[1.02]"
                >
                  <VideoCard
                    item={item}
                    cardKey={cardKey}
                    onPlay={handlePlay}
                    onPause={handlePause}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes video-marquee {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
      `}</style>
    </section>
  );
}
