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
    videoPath: 'AI_Masterclass/Balan.mp4',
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

// Infinite carousel array (5 copies of the 11 items for seamless wrap-around in both directions)
const DISPLAY_ITEMS: VideoTestimonialItem[] = [
  ...VIDEO_TESTIMONIALS,
  ...VIDEO_TESTIMONIALS,
  ...VIDEO_TESTIMONIALS,
  ...VIDEO_TESTIMONIALS,
  ...VIDEO_TESTIMONIALS,
];

interface VideoCardProps {
  item: VideoTestimonialItem;
  isActive: boolean;
  isNearby: boolean;
  onPlay: (video: HTMLVideoElement) => void;
  onPause: () => void;
}

function VideoCard({ item, isActive, isNearby, onPlay, onPause }: VideoCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const hasVideoSource = Boolean(VIDEO_BASE_URL);
  // Only mount the active and adjacent video tags to keep DOM & memory lightweight
  const videoSrc = hasVideoSource && isNearby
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
    onPlay(e.currentTarget);
  };

  const handleVideoPause = () => {
    onPause();
  };

  return (
    <figure className="card-glass relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-4 sm:p-5">
      {/* Portrait Video Area (9:16 aspect ratio) */}
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl bg-gradient-to-b from-slate-900 via-slate-800 to-brand-950 shadow-inner">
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
            className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-between bg-gradient-to-b from-slate-950/40 via-slate-900/30 to-slate-950/85 p-4 text-center select-none"
            onClick={handlePlayClick}
            aria-label={`Play video testimonial from ${item.name}`}
          >
            {/* Top pill badge */}
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium text-slate-200 backdrop-blur-md">
                <Icon name="video" size={10} className="text-brand-400" />
                Live Feedback
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                1080 &times; 1920
              </span>
            </div>

            {/* Centered Play Button Affordance */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500/90 text-white shadow-glow transition-transform duration-300 group-hover:scale-110 active:scale-95"
                aria-label={`Play video for ${item.name}`}
              >
                <Icon name="play" size={24} className="ml-0.5" />
              </button>
              <span className="mt-3 text-xs font-semibold tracking-wide text-white drop-shadow">
                {hasVideoSource ? 'Watch Testimonial' : 'Video coming soon'}
              </span>
            </div>

            {/* Bottom subtitle watermark */}
            <div className="w-full text-center">
              <span className="text-[11px] font-medium text-slate-300/80">
                {item.classType}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Participant Name and Class Type */}
      <figcaption className="mt-3.5 border-t border-slate-200/70 pt-3">
        <h3
          className={`truncate font-semibold text-slate-900 transition-colors ${
            isActive ? 'text-base font-bold text-brand-950' : 'text-sm'
          }`}
        >
          {item.name}
        </h3>
        <p className="mt-0.5 truncate text-xs text-slate-500">{item.classType}</p>
      </figcaption>
    </figure>
  );
}

export function VideoTestimonials() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  // Track starts at index 22 (the beginning of middle block 2 in 5 copies)
  const [trackIndex, setTrackIndex] = useState(22);
  const [isTransitionEnabled, setIsTransitionEnabled] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const [isPlayingAny, setIsPlayingAny] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1100);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  // Measure container and window width for responsive sliding calculations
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

  // Visible cards configuration per viewport breakpoint:
  // 320px–767px: exactly 1 visible testimonial card
  // 768px–1023px: exactly 2 visible testimonial cards
  // 1024px and above: exactly 3 visible testimonial cards
  const safeContainerWidth = containerWidth > 0 ? containerWidth : 1100;
  let visibleCount = 3;
  let cardWidth = 320;
  let gap = 24;
  let centerOffset = 0;

  if (windowWidth < 768) {
    // Mobile (320px–767px): 1 visible card
    visibleCount = 1;
    gap = 16;
    cardWidth = safeContainerWidth;
    centerOffset = -trackIndex * (cardWidth + gap);
  } else if (windowWidth < 1024) {
    // Tablet (768px–1023px): exactly 2 visible cards
    visibleCount = 2;
    gap = 20;
    cardWidth = Math.floor((safeContainerWidth - gap) / 2);
    centerOffset = -trackIndex * (cardWidth + gap);
  } else {
    // Desktop (1024px and above): exactly 3 visible cards
    visibleCount = 3;
    gap = 24;
    cardWidth = Math.floor((safeContainerWidth - 2 * gap) / 3);
    centerOffset = -(trackIndex - 1) * (cardWidth + gap);
  }

  // Move track physically to the RIGHT (visible motion: LEFT -> RIGHT)
  const slideRight = useCallback(() => {
    setIsTransitionEnabled(true);
    setTrackIndex((prev) => prev - 1);
  }, []);

  // Move track physically to the LEFT (visible motion: RIGHT -> LEFT)
  const slideLeft = useCallback(() => {
    setIsTransitionEnabled(true);
    setTrackIndex((prev) => prev + 1);
  }, []);

  // Handle seamless infinite wrap-around at the boundaries of the middle copy
  const handleTransitionEnd = () => {
    if (trackIndex >= 33) {
      // Reached 4th block, seamlessly snap back to middle block (22..32)
      setIsTransitionEnabled(false);
      setTrackIndex((prev) => prev - 11);
    } else if (trackIndex < 11) {
      // Reached 1st block, seamlessly snap forward to middle block (22..32)
      setIsTransitionEnabled(false);
      setTrackIndex((prev) => prev + 11);
    }
  };

  // Turn transitions back on after instantaneous index reset
  useEffect(() => {
    if (!isTransitionEnabled) {
      const raf = requestAnimationFrame(() => {
        setIsTransitionEnabled(true);
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isTransitionEnabled]);

  // Real participant active index (0 to 10)
  const activeParticipantIndex = ((trackIndex % 11) + 11) % 11;

  const goToSlide = (slideIndex: number) => {
    setIsTransitionEnabled(true);
    // Find closest virtual index matching slideIndex
    const currentModulo = ((trackIndex % 11) + 11) % 11;
    const diff = slideIndex - currentModulo;
    setTrackIndex((prev) => prev + diff);
  };

  // Playback management: only 1 video can play at a time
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

  // Automatic sliding: every 4500ms, paused on hover or active playback
  useEffect(() => {
    if (isHovered || isPlayingAny) return;

    const timer = setInterval(() => {
      slideLeft();
    }, 4500);

    return () => clearInterval(timer);
  }, [isHovered, isPlayingAny, slideLeft]);

  // Scroll-direction interaction (cooldown: 750ms, threshold: 50px)
  // When user scrolls DOWN: carousel visibly moves LEFT -> RIGHT (slideRight)
  // When user scrolls UP: carousel visibly moves RIGHT -> LEFT (slideLeft)
  const lastScrollY = useRef(typeof window !== 'undefined' ? window.scrollY : 0);
  const lastScrollTime = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (!inView) {
        lastScrollY.current = window.scrollY;
        return;
      }

      const currentY = window.scrollY;
      const delta = currentY - lastScrollY.current;
      const now = Date.now();

      if (Math.abs(delta) >= 50 && now - lastScrollTime.current > 750) {
        if (delta > 0) {
          // Scroll DOWN -> carousel visibly moves LEFT -> RIGHT
          slideRight();
        } else {
          // Scroll UP -> carousel visibly moves RIGHT -> LEFT
          slideLeft();
        }
        lastScrollTime.current = now;
        lastScrollY.current = currentY;
      } else if (Math.abs(delta) >= 50) {
        lastScrollY.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [slideRight, slideLeft]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      slideRight();
    } else if (e.key === 'ArrowRight') {
      slideLeft();
    }
  };

  return (
    <section
      ref={sectionRef}
      className="section-pad overflow-hidden border-t border-slate-200/50 bg-slate-50/60"
      aria-label="Participant Video Testimonials"
    >
      <div className="container-page">
        <SectionHeading
          eyebrow="Video Testimonials"
          title="What Our Participants Say"
          subtitle="Real experiences shared by participants from our AI and Claude Masterclasses."
        />

        {/* Carousel Viewport Container */}
        <div
          ref={containerRef}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => {
            setIsHovered(false);
            setHoveredCardIndex(null);
          }}
          className="relative mx-auto mt-6 w-full max-w-6xl overflow-hidden py-14 sm:py-20 select-none focus:outline-none"
        >
          {/* Left Arrow Navigation Button */}
          <button
            type="button"
            onClick={slideRight}
            aria-label="Previous testimonial"
            className="absolute left-2 top-1/2 z-40 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-700 shadow-soft backdrop-blur-md transition-all duration-200 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 active:scale-95 sm:left-4"
          >
            <Icon name="arrow-right" size={20} className="rotate-180" />
          </button>

          {/* Right Arrow Navigation Button */}
          <button
            type="button"
            onClick={slideLeft}
            aria-label="Next testimonial"
            className="absolute right-2 top-1/2 z-40 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-700 shadow-soft backdrop-blur-md transition-all duration-200 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 active:scale-95 sm:right-4"
          >
            <Icon name="arrow-right" size={20} />
          </button>

          {/* Sliding Track */}
          <div
            onTransitionEnd={handleTransitionEnd}
            style={{
              transform: `translateX(${centerOffset}px)`,
              transition: isTransitionEnabled
                ? 'transform 550ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {DISPLAY_ITEMS.map((item, index) => {
              const isCenter = index === trackIndex;
              const isHoveredCard = hoveredCardIndex === index;
              const isNearby = Math.abs(index - trackIndex) <= 1;

              return (
                <div
                  key={`${item.id}-${index}`}
                  onMouseEnter={() => {
                    setHoveredCardIndex(index);
                    setIsHovered(true);
                  }}
                  onMouseLeave={() => {
                    setHoveredCardIndex(null);
                    setIsHovered(false);
                  }}
                  style={{
                    width: `${cardWidth}px`,
                    marginRight: `${gap}px`,
                    flexShrink: 0,
                  }}
                  className={`relative transition-all duration-300 ease-out will-change-transform hover:scale-[1.25] hover:z-30 hover:shadow-2xl hover:ring-2 hover:ring-brand-500/70 ${
                    isHoveredCard
                      ? 'scale-[1.25] z-30 shadow-2xl ring-2 ring-brand-500/70'
                      : isCenter
                      ? 'scale-100 z-10 shadow-xl ring-1 ring-brand-500/40'
                      : 'scale-[0.95] z-0 opacity-85 hover:opacity-100'
                  }`}
                >
                  <VideoCard
                    item={item}
                    isActive={isCenter}
                    isNearby={isNearby}
                    onPlay={handlePlay}
                    onPause={handlePause}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Carousel Pagination Dots */}
        <div
          className="mt-2 flex items-center justify-center gap-1.5 sm:gap-2"
          role="tablist"
          aria-label="Testimonial slides"
        >
          {VIDEO_TESTIMONIALS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === activeParticipantIndex}
              aria-label={`Go to slide ${idx + 1}: ${item.name}`}
              onClick={() => goToSlide(idx)}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === activeParticipantIndex
                  ? 'w-7 bg-brand-600'
                  : 'w-2 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
