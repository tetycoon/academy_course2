const FEATURES = [
  {
    icon: '🎓',
    title: 'Expert Instructors',
    description:
      'Learn directly from industry professionals with years of real-world experience.',
  },
  {
    icon: '🗂️',
    title: 'Structured Learning',
    description:
      'Curriculum designed in logical steps so every concept builds on the last.',
  },
  {
    icon: '📅',
    title: 'Live Batches',
    description:
      'Join scheduled live sessions and ask questions in real time.',
  },
  {
    icon: '📜',
    title: 'Verified Certificates',
    description:
      'Earn shareable certificates that prove the skills you have mastered.',
  },
  {
    icon: '🔓',
    title: 'Lifetime Access',
    description:
      'Watch lectures and materials forever, at your own pace and schedule.',
  },
  {
    icon: '🤝',
    title: 'Dedicated Support',
    description:
      'Get help from mentors and support staff whenever you are stuck.',
  },
];

export function WhyUs() {
  return (
    <section className="section-pad">
      <div className="container-page">
        <div className="text-center">
          <h2 className="section-title">Why Learn With Us</h2>
          <p className="section-subtitle">
            Everything you need to go from beginner to job-ready.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-2xl">
                {feature.icon}
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
