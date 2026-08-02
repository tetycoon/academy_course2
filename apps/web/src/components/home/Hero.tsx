import { Link } from 'react-router-dom';

const STATS = [
  { value: '25+', label: 'Expert-led courses' },
  { value: '4,000+', label: 'Students trained' },
  { value: '100%', label: 'Verified certificates' },
  { value: '24/7', label: 'Lifetime access' },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700">
      <div className="pointer-events-none absolute inset-0 opacity-20" />
      <div className="container-page relative py-20 text-center sm:py-28">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
          Learn Without Limits
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-brand-50 sm:text-xl">
          Expert-led online courses, live batches and verified certificates —
          build in-demand skills at your own pace.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            to="/courses"
            className="btn bg-white px-7 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            Browse Courses
          </Link>
          <a
            href="#categories"
            className="btn border border-white/40 px-7 py-3 text-sm font-semibold text-white hover:bg-white/10"
          >
            Explore Topics
          </a>
        </div>
        <dl className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label}>
              <dt className="sr-only">{stat.label}</dt>
              <dd className="text-2xl font-bold text-white sm:text-3xl">
                {stat.value}
              </dd>
              <dd className="mt-1 text-xs text-brand-100 sm:text-sm">
                {stat.label}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
