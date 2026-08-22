import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';

const TESTIMONIALS = [
  {
    quote:
      'The structured curriculum and live batches made all the difference. I landed a developer role within three months of finishing.',
    name: 'Ananya R.',
    role: 'Frontend Developer',
    rating: 5,
    gradient: 'from-brand-500 to-brand-700',
  },
  {
    quote:
      'Instructors explain every concept with real examples. The certificate helped me get noticed by recruiters.',
    name: 'Rahul K.',
    role: 'Data Analyst',
    rating: 5,
    gradient: 'from-violet-500 to-violet-700',
  },
  {
    quote:
      'Lifetime access meant I could learn around my job. The support team was always quick to respond.',
    name: 'Divya S.',
    role: 'Product Manager',
    rating: 5,
    gradient: 'from-cyan-500 to-sky-600',
  },
];

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <svg
          key={index}
          viewBox="0 0 20 20"
          className={`h-4 w-4 ${index < rating ? 'text-amber-400' : 'text-slate-200'}`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M10 1.8l2.5 5.1 5.6.8-4 3.9.9 5.6L10 14.6 5 17.2l1-5.6-4.1-3.9 5.6-.8L10 1.8z" />
        </svg>
      ))}
    </div>
  );
}

export function Testimonials() {
  return (
    <section className="section-pad bg-aurora">
      <div className="container-page">
        <SectionHeading
          eyebrow="Student stories"
          title="What our students say"
          subtitle="Thousands of learners have transformed their careers with us."
        />

        <Scroll3D preset="swing" className="mt-12">
          <StaggerGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((testimonial) => (
              <StaggerItem key={testimonial.name}>
              <TiltCard intensity={2.5} lift={5} scale={1.015} className="h-full">
                <figure className="card-glass flex h-full flex-col p-6">
                  <span
                    aria-hidden="true"
                    className="text-4xl font-serif leading-none text-brand-200"
                  >
                    &ldquo;
                  </span>
                  <blockquote className="-mt-3 flex-1 text-sm leading-7 text-slate-700">
                    {testimonial.quote}
                  </blockquote>
                  <Stars rating={testimonial.rating} />
                  <figcaption className="mt-4 flex items-center gap-3 border-t border-slate-200/70 pt-4">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${testimonial.gradient} text-sm font-bold text-white shadow-soft`}
                    >
                      {testimonial.name.charAt(0)}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{testimonial.name}</div>
                      <div className="text-xs text-slate-500">{testimonial.role}</div>
                    </div>
                  </figcaption>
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
