import { useEffect, useRef, useState } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';

const TESTIMONIALS = [
  {
    id: 'testimonial-1',
    sender: 'Masterclass Participant',
    time: '10:42 AM',
    widthStyle: 'w-[96%] sm:w-[92%] md:w-[88%] lg:w-[82%] max-w-3xl',
    quote: `Hello

I just want to say this session was really powerful. No fluff, no wasting time. Everything was clear, direct, and practical.

It didn’t feel like a normal training. It actually changed the way I look at AI for business. Now I can clearly see how to use it to save time, reduce manual work, and grow faster in a smarter way.

Honestly, this felt like getting at least $1000 worth of value in just a few hours.

I would really love to attend this 3-hour session one more time again, because I know I can pick up even more the second round.

Big thanks to Mr. Anonthy for explaining everything in such a simple and real way. Respect 🙏`,
  },
  {
    id: 'testimonial-2',
    sender: 'Masterclass Participant',
    time: '11:15 AM',
    widthStyle: 'w-auto min-w-[220px] max-w-xs',
    quote: 'Your content is good Antony',
  },
  {
    id: 'testimonial-3',
    sender: 'Masterclass Participant',
    time: '2:30 PM',
    widthStyle: 'w-[88%] sm:w-[72%] md:w-[58%] lg:w-[48%] max-w-md lg:max-w-lg',
    quote:
      'I am really proud of you...you are your excellent job. Mark my words...you will be a super star in this AI industry very soon 👏👏',
  },
  {
    id: 'testimonial-4',
    sender: 'Masterclass Participant',
    time: '4:18 PM',
    widthStyle: 'w-[92%] sm:w-[80%] md:w-[68%] lg:w-[58%] max-w-lg lg:max-w-xl',
    quote:
      "I recently attended his session, and it was truly exceptional, unlike the typical 99 rs sessions. I can honestly say he conducted it with genuine personal interest and valued every participant's time. Cheers to you, Antony, keep up the great work! 💪",
  },
];

// Duplicate the 4 testimonials once to create a seamless infinite loop
const DISPLAY_TESTIMONIALS = [...TESTIMONIALS, ...TESTIMONIALS];

export function Testimonials() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(896);
  const [isHovered, setIsHovered] = useState(false);

  // Measure container width so each slot is exactly 100% of the viewport container
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);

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
      window.removeEventListener('resize', updateWidth);
      observer?.disconnect();
    };
  }, []);

  const safeSlotWidth = containerWidth > 0 ? containerWidth : 896;

  return (
    <section
      className="section-pad bg-aurora overflow-hidden border-t border-slate-200/50"
      aria-label="Participant Testimonials"
    >
      <div className="container-page">
        <SectionHeading
          eyebrow="Participant appreciation"
          title="What our participants say"
          subtitle="Direct feedback and real appreciation from our participants."
        />

        {/* WhatsApp Chat Interface Window */}
        <div className="relative mx-auto mt-10 w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200/90 bg-[#efeae2] shadow-lift">
          {/* Chat Window Top Bar */}
          <div className="flex items-center justify-between border-b border-[#d1d7db] bg-[#f0f2f5] px-4 py-3 sm:px-6 select-none">
            <div className="flex items-center gap-3">
              {/* Profile Avatar */}
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 font-bold text-white shadow-soft">
                <span className="text-sm">TT</span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  Tech Tycoon Academy — Participant Feedback
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Verified Masterclass Attendees
                </p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs border border-slate-200/60">
                Direct WhatsApp Feedback
              </span>
            </div>
          </div>

          {/* Date pill separator */}
          <div className="flex justify-center pt-3 pb-2 select-none">
            <span className="rounded-lg bg-white/90 px-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-500 shadow-2xs">
              Today • Recent Masterclass
            </span>
          </div>

          {/* Marquee Viewport with Fixed Stable Height to eliminate any layout shift */}
          <div
            ref={containerRef}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="relative flex h-[460px] sm:h-[420px] md:h-[380px] lg:h-[360px] w-full items-center overflow-hidden"
          >
            {/* Subtle Edge Fades for smooth entry and exit */}
            <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-6 sm:w-12 bg-gradient-to-r from-[#efeae2]/90 to-transparent" />
            <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-6 sm:w-12 bg-gradient-to-l from-[#efeae2]/90 to-transparent" />

            {/* Continuous linear RIGHT -> LEFT marquee track: exactly 1 slot visible at a time */}
            <div
              className="flex h-full w-max items-center will-change-transform"
              style={{
                animation: 'chat-marquee 75s linear infinite',
                animationPlayState: isHovered ? 'paused' : 'running',
              }}
            >
              {DISPLAY_TESTIMONIALS.map((testimonial, idx) => (
                <div
                  key={`${testimonial.id}-${idx}`}
                  style={{
                    width: `${safeSlotWidth}px`,
                    flexShrink: 0,
                  }}
                  className="flex h-full items-center justify-center px-4 sm:px-8"
                >
                  {/* WhatsApp Message Bubble */}
                  <div
                    className={`relative rounded-2xl rounded-tr-xs bg-[#d9fdd3] text-slate-800 shadow-[0_1px_1.5px_rgba(11,20,26,0.13)] border border-[#c6f0be] p-3.5 sm:p-4 select-text ${testimonial.widthStyle}`}
                  >
                    {/* WhatsApp Message Tail SVG */}
                    <svg
                      className="absolute -right-2 top-0 h-3.5 w-2.5 pointer-events-none"
                      viewBox="0 0 8 13"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        opacity="0.12"
                        d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z"
                        fill="#000"
                      />
                      <path
                        d="M5.188 0H0v11.193l6.467-8.625C7.526 1.156 6.958 0 5.188 0z"
                        fill="#d9fdd3"
                      />
                    </svg>

                    {/* Sender Header */}
                    <div className="mb-1.5 flex items-center justify-between border-b border-emerald-900/10 pb-1">
                      <span className="text-[11px] font-semibold text-emerald-800">
                        {testimonial.sender}
                      </span>
                      <span className="text-[9.5px] font-medium text-emerald-700/70">
                        Verified Student
                      </span>
                    </div>

                    {/* Verbatim Quote Content */}
                    <blockquote className="text-[12px] sm:text-[13px] leading-relaxed text-[#111b21] whitespace-pre-line font-sans">
                      {testimonial.quote}
                    </blockquote>

                    {/* Timestamp & WhatsApp Blue Double Check */}
                    <div className="mt-2 flex items-center justify-end gap-1.5 select-none text-[10.5px] text-slate-500">
                      <span>{testimonial.time}</span>
                      <span
                        className="inline-flex items-center text-[#53bdeb] ml-0.5"
                        title="Delivered & Read"
                        aria-label="Delivered and Read"
                      >
                        <svg className="h-3.5 w-3.5" viewBox="0 0 16 15" fill="none">
                          <path
                            d="M15.01 3.316l-7.98 8.41-3.69-3.88a.75.75 0 00-1.09 1.03l4.24 4.46a.75.75 0 001.09 0l8.52-8.99a.75.75 0 10-1.09-1.03z"
                            fill="currentColor"
                          />
                          <path
                            d="M11.01 3.316l-7.98 8.41-1.69-1.78a.75.75 0 00-1.09 1.03l2.24 2.36a.75.75 0 001.09 0l8.52-8.99a.75.75 0 10-1.09-1.03z"
                            fill="currentColor"
                          />
                        </svg>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes chat-marquee {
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
