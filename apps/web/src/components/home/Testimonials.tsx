const TESTIMONIALS = [
  {
    quote:
      'The structured curriculum and live batches made all the difference. I landed a developer role within three months of finishing.',
    name: 'Ananya R.',
    role: 'Frontend Developer',
  },
  {
    quote:
      'Instructors explain every concept with real examples. The certificate helped me get noticed by recruiters.',
    name: 'Rahul K.',
    role: 'Data Analyst',
  },
  {
    quote:
      'Lifetime access meant I could learn around my job. The support team was always quick to respond.',
    name: 'Divya S.',
    role: 'Product Manager',
  },
];

export function Testimonials() {
  return (
    <section className="section-pad">
      <div className="container-page">
        <div className="text-center">
          <h2 className="section-title">What Our Students Say</h2>
          <p className="section-subtitle">
            Thousands of learners have transformed their careers with us.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((testimonial) => (
            <figure
              key={testimonial.name}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
            >
              <blockquote className="flex-1 text-sm leading-relaxed text-slate-700">
                &ldquo;{testimonial.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 font-bold text-brand-700">
                  {testimonial.name.charAt(0)}
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {testimonial.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {testimonial.role}
                  </div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
