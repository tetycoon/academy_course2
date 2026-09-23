import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/ui/BrandMark';
import { Icon } from '@/components/ui/Icon';

const QUICK_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/courses', label: 'All Courses' },
  { to: '/bundles', label: 'Bundles' },
  { to: '/portal/login', label: 'Student Login' },
];

const TOPICS = ['Claude AI', 'Cybersecurity', 'Prompt Engineering', 'AI-Digital Marketing'];

const CONTACT = [
  { icon: 'support' as const, text: 'support@techtycoon.in' },
  { icon: 'users' as const, text: '+91 6379209689' },
  { icon: 'calendar' as const, text: 'Mon – Sat, 9 AM – 7 PM' },
];

const LEGAL_LINKS = [
  { to: '/privacy-policy', label: 'Privacy Policy' },
  { to: '/terms-and-conditions', label: 'Terms & Conditions' },
];

export function Footer() {
  return (
    <footer className="relative mt-auto border-t border-slate-200/80 bg-aurora">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-14 w-14 rounded-card text-sm" />
            <span className="text-base font-bold text-slate-900">Tech Tycoon Academy</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-500">
            Expert-led online courses, live batches and verified certificates to take your career to
            the next level.
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <Icon name="shield" size={14} />
            Secure Razorpay checkout
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Quick Links</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {QUICK_LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="inline-flex items-center gap-1.5 text-slate-500 transition-colors hover:text-brand-700"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Popular Topics</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500">
            {TOPICS.map((topic) => (
              <li key={topic}>
                <Link to="/courses" className="transition-colors hover:text-brand-700">
                  {topic}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Contact</h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-500">
            {CONTACT.map((item) => (
              <li key={item.text} className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-soft bg-white text-brand-600 shadow-soft">
                  <Icon name={item.icon} size={14} />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200/80 bg-white/60 backdrop-blur">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} Tech Tycoon Academy. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            {LEGAL_LINKS.map((link, index) => (
              <span key={link.to} className="flex items-center gap-4">
                {index > 0 && <span className="text-slate-300">•</span>}
                <Link to={link.to} className="transition-colors hover:text-brand-700">
                  {link.label}
                </Link>
              </span>
            ))}
          </div>
          <p className="font-medium text-gradient-brand">Learn Without Limits</p>
        </div>
      </div>
    </footer>
  );
}
