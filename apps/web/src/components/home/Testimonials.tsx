import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon } from '@/components/ui/Icon';

const TESTIMONIALS = [
  {
    id: 'testimonial-1',
    quote: `Hello

I just want to say this session was really powerful. No fluff, no wasting time. Everything was clear, direct, and practical.

It didn’t feel like a normal training. It actually changed the way I look at AI for business. Now I can clearly see how to use it to save time, reduce manual work, and grow faster in a smarter way.

Honestly, this felt like getting at least $1000 worth of value in just a few hours.

I would really love to attend this 3-hour session one more time again, because I know I can pick up even more the second round.

Big thanks to Mr. Anonthy for explaining everything in such a simple and real way. Respect 🙏`,
  },
  {
    id: 'testimonial-2',
    quote: 'Your content is good Antony',
  },
  {
    id: 'testimonial-3',
    quote:
      'I am really proud of you...you are your excellent job. Mark my words...you will be a super star in this AI industry very soon 👏👏',
  },
  {
    id: 'testimonial-4',
    quote:
      "I recently attended his session, and it was truly exceptional, unlike the typical 99 rs sessions. I can honestly say he conducted it with genuine personal interest and valued every participant's time. Cheers to you, Antony, keep up the great work! 💪",
  },
];

export function Testimonials() {
  return (
    <section className="section-pad bg-aurora">
      <div className="container-page">
        <SectionHeading
          eyebrow="Participant appreciation"
          title="What our participants say"
          subtitle="Direct feedback and real appreciation from our participants."
        />

        <Scroll3D preset="swing" className="mt-12">
          <StaggerGroup className="grid gap-6 md:grid-cols-2">
            {TESTIMONIALS.map((testimonial) => (
              <StaggerItem key={testimonial.id}>
                <TiltCard intensity={2.5} lift={5} scale={1.015} className="h-full">
                  <figure className="card-glass flex h-full flex-col justify-between p-6 sm:p-7">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          aria-hidden="true"
                          className="text-4xl font-serif leading-none text-brand-300"
                        >
                          &ldquo;
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50/80 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                          <Icon name="check-circle" size={12} className="text-brand-600" />
                          Participant Feedback
                        </span>
                      </div>
                      <blockquote className="mt-3 text-sm leading-7 text-slate-700 whitespace-pre-line">
                        {testimonial.quote}
                      </blockquote>
                    </div>
                  </figure>
                </TiltCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </Scroll3D>
      </div>
    </section>
  );
}
