import { useCallback, useEffect, useRef, useState } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Icon } from '@/components/ui/Icon';

export interface VideoTestimonialItem {
  id: string;
  name: string;
  classType: 'AI Masterclass' | 'Claude Masterclass';
  videoPath: string;
  thumbnail: string;
}

export const VIDEO_TESTIMONIALS: VideoTestimonialItem[] = [
  // AI Masterclass
  {
    id: 'video-balan',
    name: 'Balan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/balan.mp4',
    thumbnail: 'AI_Masterclass/balan.webp',
  },
  {
    id: 'video-gokulapriyan',
    name: 'Gokulapriyan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/Gokulapriyan.mp4',
    thumbnail: 'AI_Masterclass/gokulapriyan.webp',
  },
  {
    id: 'video-karthick',
    name: 'Karthick',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/karthick.mp4',
    thumbnail: 'AI_Masterclass/karthick.webp',
  },
  {
    id: 'video-ranjithkumar-sambath',
    name: 'Ranjithkumar Sambath',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/Ranjithkumar Sambath.mp4',
    thumbnail: 'AI_Masterclass/ranjithkumar_sambath.webp',
  },
  {
    id: 'video-sheridian',
    name: 'Sheridian',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sheridian.mp4',
    thumbnail: 'AI_Masterclass/sheridian.webp',
  },
  {
    id: 'video-sivarama-krishnan',
    name: 'Sivarama Krishnan',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sivarama krishnan.mp4',
    thumbnail: 'AI_Masterclass/sivarama_krishnan.webp',
  },
  {
    id: 'video-sree',
    name: 'Sree',
    classType: 'AI Masterclass',
    videoPath: 'AI_Masterclass/sree_testimonial.mp4',
    thumbnail: 'AI_Masterclass/sree.webp',
  },
  // Claude Masterclass
  {
    id: 'video-aneetha-subramaniam',
    name: 'Aneetha Subramaniam',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/aneetha subramaniam.mp4',
    thumbnail: 'Claude_Masterclass/aneetha_subramaniam.webp',
  },
  {
    id: 'video-ebinesar',
    name: 'Ebinesar',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/ebinesar testimonial.mp4',
    thumbnail: 'Claude_Masterclass/ebinesar.webp',
  },
  {
    id: 'video-saravanan',
    name: 'Saravanan',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/saravanan.mp4',
    thumbnail: 'Claude_Masterclass/saravanan.webp',
  },
  {
    id: 'video-zufiya',
    name: 'Zufiya',
    classType: 'Claude Masterclass',
    videoPath: 'Claude_Masterclass/zufiya.mp4',
    thumbnail: 'Claude_Masterclass/zufiya.webp',
  },
];

// Configurable video base URL (e.g. from Cloudflare R2 or CDN).
const VIDEO_BASE_URL =
  (import.meta.env.VITE_TESTIMONIAL_VIDEO_BASE_URL as string | undefined)?.trim() ?? '';

// Configurable poster/thumbnail endpoint
const THUMBNAIL_BASE_URL =
  (import.meta.env.VITE_TESTIMONIAL_THUMBNAIL_BASE_URL as string | undefined)?.trim() ?? '';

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
      : `${import.meta.env.BASE_URL}testimonials/thumbnails/${encodeURI(item.thumbnail)}`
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
    <figure className="card-glass relative flex h-full flex-col justify-between overflow-hidden rounded-xl p-2.5 sm:p-3 shadow-soft transition-all duration-200 [@media(hover:hover)]:hover:shadow-lift [@media(hover:hover)]:hover:border-brand-300 [@media(hover:hover)]:hover:scale-[1.015]">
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
        ) : (
          /* Image Fallback if video URL is unset */
          posterSrc && (
            <img
              src={posterSrc}
              alt={`Participant ${item.name}`}
              className="h-full w-full object-cover"
            />
          )
        )}

        {/* Real Face Thumbnail Overlay with Play Button Affordance (shown until user plays) */}
        {(!hasStarted || !videoSrc) && (
          <div
            className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-between bg-gradient-to-b from-slate-950/40 via-transparent to-slate-950/80 p-3 text-center select-none"
            onClick={handlePlayClick}
            aria-label={`Play video testimonial from ${item.name}`}
          >
            {/* Top class type badge */}
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[10px] font-semibold text-brand-300 backdrop-blur-md">
                <Icon name="video" size={10} className="text-brand-400" />
                {item.classType}
              </span>
            </div>

            {/* Centered Play Button Affordance */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-brand-600/90 text-white shadow-glow transition-transform duration-200 [@media(hover:hover)]:group-hover:scale-110 active:scale-95"
                aria-label={`Play video for ${item.name}`}
              >
                <Icon name="play" size={20} className="ml-0.5" />
              </button>
              <span className="mt-2 text-xs font-semibold tracking-wide text-white drop-shadow-md">
                {hasVideoSource ? 'Watch Testimonial' : 'Video coming soon'}
              </span>
            </div>

            {/* Bottom participant watermark name overlay */}
            <div className="w-full text-center">
              <span className="text-[11px] font-medium text-slate-200/90 truncate block">
                {item.name}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Participant Name and Class Type Caption */}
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

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isPlayingAny, setIsPlayingAny] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1152);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const touchStartX = useRef<number | null>(null);
  const lastScrollY = useRef<number>(0);
  const lastCarouselScrollTime = useRef<number>(0);

  // Measure container and window width for responsive card calculations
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

  // Structural carousel configuration:
  // Desktop (>= 1024px): 3 cards visible
  // Tablet (768px - 1023px): 2 cards visible
  // Mobile (< 768px): 1 card visible
  const safeContainerWidth = containerWidth > 0 ? containerWidth : 1152;
  const gap = windowWidth < 768 ? 12 : 16;

  let visibleCardsCount = 3;
  if (windowWidth < 768) {
    visibleCardsCount = 1;
  } else if (windowWidth < 1024) {
    visibleCardsCount = 2;
  }

  let cardWidth = 320;
  if (windowWidth >= 1024) {
    cardWidth = Math.max(260, (safeContainerWidth - (visibleCardsCount - 1) * gap) / visibleCardsCount);
  } else if (windowWidth >= 768) {
    cardWidth = Math.max(280, (safeContainerWidth - (visibleCardsCount - 1) * gap) / visibleCardsCount);
  } else {
    cardWidth = Math.min(safeContainerWidth - 24, 340);
  }

  const maxIndex = Math.max(0, VIDEO_TESTIMONIALS.length - visibleCardsCount);

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }, [maxIndex]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  }, [maxIndex]);

  // Auto-sliding interval when not hovered or playing video
  useEffect(() => {
    if (isHovered || isPlayingAny) return;
    const timer = setInterval(() => {
      goNext();
    }, 5000);
    return () => clearInterval(timer);
  }, [isHovered, isPlayingAny, goNext]);

  // Passive scroll direction interaction:
  // Scroll DOWN -> carousel visually moves LEFT -> RIGHT (goPrev)
  // Scroll UP   -> carousel visually moves RIGHT -> LEFT (goNext)
  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const handleScroll = () => {
      if (isPlayingAny) return;

      const now = Date.now();
      if (now - lastCarouselScrollTime.current < 750) {
        return;
      }

      const currentScrollY = window.scrollY;
      const diff = currentScrollY - lastScrollY.current;

      if (Math.abs(diff) < 50) {
        return;
      }

      if (diff > 0) {
        // Scroll DOWN -> visual LEFT -> RIGHT
        goPrev();
      } else {
        // Scroll UP -> visual RIGHT -> LEFT
        goNext();
      }

      lastScrollY.current = currentScrollY;
      lastCarouselScrollTime.current = now;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isPlayingAny, goNext, goPrev]);

  // Touch gesture support on mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        goNext();
      } else {
        goPrev();
      }
    }
    touchStartX.current = null;
  };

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

  return (
    <section
      className="section-pad overflow-hidden border-t border-slate-200/50 bg-slate-50/60"
      aria-label="Participant Video Testimonials"
    >
      <div className="container-page">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <SectionHeading
            eyebrow="Video Testimonials"
            title="What Our Participants Say"
            subtitle="Real experiences shared by participants from our AI and Claude Masterclasses."
          />

          {/* Desktop & Mobile Arrow Controls outside participant faces */}
          <div className="flex items-center gap-2 self-end sm:self-auto pb-1">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous testimonial slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 active:scale-95"
            >
              <svg className="h-4 w-4 stroke-[2]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next testimonial slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 active:scale-95"
            >
              <svg className="h-4 w-4 stroke-[2]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Carousel Viewport Container */}
        <div
          ref={containerRef}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative mx-auto mt-8 w-full overflow-hidden py-2 select-none"
        >
          {/* Track slider */}
          <div
            className="flex items-stretch transition-transform duration-500 ease-out"
            style={{
              transform: `translateX(-${currentIndex * (cardWidth + gap)}px)`,
            }}
          >
            {VIDEO_TESTIMONIALS.map((item) => {
              const cardKey = item.id;
              return (
                <div
                  key={cardKey}
                  style={{
                    width: `${cardWidth}px`,
                    marginRight: `${gap}px`,
                    flexShrink: 0,
                  }}
                  className="h-full"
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

        {/* Carousel Pagination Dots */}
        <div
          className="mt-6 flex items-center justify-center gap-1.5 sm:gap-2"
          role="tablist"
          aria-label="Testimonial slides"
        >
          {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={idx === currentIndex}
              aria-label={`Go to slide ${idx + 1}`}
              onClick={() => setCurrentIndex(idx)}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === currentIndex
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
