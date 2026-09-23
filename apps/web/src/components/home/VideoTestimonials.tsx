import { useCallback, useRef } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon } from '@/components/ui/Icon';

export interface VideoTestimonialItem {
  id: string;
  name: string;
  classType: 'AI Masterclass' | 'Claude Masterclass';
  videoPath: string;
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

const VIDEO_BASE_URL =
  (import.meta.env.VITE_TESTIMONIAL_VIDEO_BASE_URL as string | undefined)?.trim() ||
  'https://pub-764925a38aa24b00b27eafb5c4fa5b16.r2.dev';

function VideoCard({
  item,
  onPlay,
}: {
  item: VideoTestimonialItem;
  onPlay: (video: HTMLVideoElement) => void;
}) {
  const hasVideoSource = Boolean(VIDEO_BASE_URL);
  const videoSrc = hasVideoSource
    ? `${VIDEO_BASE_URL.replace(/\/$/, '')}/${encodeURI(item.videoPath)}`
    : null;

  return (
    <figure className="card-glass flex h-full flex-col justify-between overflow-hidden p-5 sm:p-6">
      {/* Video Area (16:9) */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900/90 shadow-inner">
        {videoSrc ? (
          <video
            src={videoSrc}
            controls
            playsInline
            preload="none"
            onPlay={(e) => onPlay(e.currentTarget)}
            className="h-full w-full object-cover"
            aria-label={`Video testimonial from ${item.name}`}
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center p-4 text-center select-none"
            aria-label={`Video from ${item.name} coming soon`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white shadow-soft backdrop-blur-sm">
              <Icon name="video" size={20} className="text-brand-300" />
            </div>
            <p className="mt-2.5 text-xs font-medium tracking-wide text-slate-300">
              Video coming soon
            </p>
          </div>
        )}
      </div>

      {/* Participant Name and Class Type */}
      <figcaption className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3.5">
        <h3 className="text-sm font-semibold text-slate-900">{item.name}</h3>
        <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-50/80 px-2.5 py-0.5 text-[11px] font-medium text-brand-700">
          {item.classType}
        </span>
      </figcaption>
    </figure>
  );
}

export function VideoTestimonials() {
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);

  const handlePlay = useCallback((video: HTMLVideoElement) => {
    if (activeVideoRef.current && activeVideoRef.current !== video) {
      activeVideoRef.current.pause();
    }
    activeVideoRef.current = video;
  }, []);

  return (
    <section className="section-pad border-t border-slate-200/50 bg-slate-50/60">
      <div className="container-page">
        <SectionHeading
          eyebrow="Video Testimonials"
          title="What Our Participants Say"
          subtitle="Real experiences shared by participants from our AI and Claude Masterclasses."
        />

        <Scroll3D preset="swing" className="mt-12">
          <StaggerGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VIDEO_TESTIMONIALS.map((item) => (
              <StaggerItem key={item.id}>
                <TiltCard intensity={2.5} lift={5} scale={1.015} className="h-full">
                  <VideoCard item={item} onPlay={handlePlay} />
                </TiltCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </Scroll3D>
      </div>
    </section>
  );
}
