import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-slate-900 text-slate-400">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-indigo-600 text-xs font-extrabold text-white">
              A
            </span>
            <span className="text-base font-bold text-white">
              Antony Courses
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed">
            Expert-led online courses, live batches and verified certificates to
            take your career to the next level.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Quick Links</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-white">
                Home
              </Link>
            </li>
            <li>
              <Link to="/courses" className="hover:text-white">
                All Courses
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white">
                Admin Login
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Popular Topics</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>Web Development</li>
            <li>Data Science</li>
            <li>Mobile Development</li>
            <li>Cloud & DevOps</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Contact</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>support@antonycourses.com</li>
            <li>+91 98765 43210</li>
            <li>Mon – Sat, 9 AM – 7 PM</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} Antony Online Course Software. All
            rights reserved.
          </p>
          <p>Learn Without Limits</p>
        </div>
      </div>
    </footer>
  );
}
