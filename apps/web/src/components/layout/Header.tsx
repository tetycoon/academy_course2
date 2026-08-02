import { Link, NavLink } from 'react-router-dom';
import { useAdminStore } from '@/store/auth-store';
import { useAdminLogout } from '@/hooks/use-auth';

function navClass(isActive: boolean): string {
  return `text-sm font-medium transition-colors ${
    isActive ? 'text-brand-700' : 'text-slate-600 hover:text-brand-700'
  }`;
}

export function Header() {
  const { admin, isHydrated } = useAdminStore();
  const logout = useAdminLogout();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-indigo-700 text-sm font-extrabold text-white">
            A
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Antony <span className="text-brand-600">Courses</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <NavLink to="/" end className={({ isActive }) => navClass(isActive)}>
            Home
          </NavLink>
          <NavLink
            to="/courses"
            className={({ isActive }) => navClass(isActive)}
          >
            Courses
          </NavLink>
        </nav>

        <div className="flex items-center gap-3">
          {isHydrated && admin ? (
            <>
              <Link
                to="/dashboard"
                className="text-sm font-medium text-slate-700 hover:text-brand-700"
              >
                {admin.name}
              </Link>
              <button
                type="button"
                onClick={() => logout.mutate()}
                className="btn border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="btn bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              Admin Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
