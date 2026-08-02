import { Link } from 'react-router-dom';

export function CtaBanner() {
  return (
    <section className="section-pad">
      <div className="container-page">
        <div className="rounded-3xl bg-gradient-to-r from-brand-700 to-indigo-700 px-8 py-14 text-center shadow-card sm:px-14">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to start learning today?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-brand-50">
            Explore our catalog and find the course that matches your goals.
            Enrollment is just a click away.
          </p>
          <Link
            to="/courses"
            className="btn mt-8 bg-white px-7 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            Browse Courses
          </Link>
        </div>
      </div>
    </section>
  );
}
