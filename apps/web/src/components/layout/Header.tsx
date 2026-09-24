import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAdminStore } from '@/store/auth-store';
import { useCustomerStore } from '@/store/customer-store';
import { useAdminLogout } from '@/hooks/use-auth';
import { useCustomerLogout } from '@/hooks/use-portal';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { BrandMark } from '@/components/ui/BrandMark';

interface NavItem {
  id: 'home' | 'courses' | 'bundles' | 'categories' | 'trainers';
  to: string;
  label: string;
  isSection?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', to: '/', label: 'Home' },
  { id: 'courses', to: '/courses', label: 'Courses' },
  { id: 'bundles', to: '/bundles', label: 'Bundles' },
  { id: 'categories', to: '/#categories', label: 'Categories', isSection: true },
  { id: 'trainers', to: '/#trainers', label: 'Trainers', isSection: true },
];

function navClass(isActive: boolean): string {
  return `relative py-1.5 text-sm font-medium transition-colors ${
    isActive ? 'text-brand-700' : 'text-slate-600 hover:text-brand-700'
  }`;
}

export function Header() {
  const { admin, isHydrated: adminHydrated } = useAdminStore();
  const { customer, isHydrated: customerHydrated } = useCustomerStore();
  const logout = useAdminLogout();
  const customerLogout = useCustomerLogout();
  const reducedMotion = useReducedMotion();
  const location = useLocation();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'home' | 'categories' | 'trainers' | null>('home');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile sheet whenever the route or hash changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  // Smooth-scroll to homepage sections when hash is present or changes
  useEffect(() => {
    if (location.pathname === '/' && location.hash) {
      const sectionId = location.hash.replace('#', '');
      const scroll = () => {
        const element = document.getElementById(sectionId);
        if (element) {
          element.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        }
      };
      scroll();
      const timer = window.setTimeout(scroll, 120);
      return () => window.clearTimeout(timer);
    }
  }, [location.pathname, location.hash, reducedMotion]);

  // Viewport intersection observer to determine active homepage section accurately
  useEffect(() => {
    if (location.pathname !== '/') {
      setActiveSection(null);
      return;
    }

    if (window.scrollY < 200) {
      setActiveSection('home');
    }

    const observerOptions: IntersectionObserverInit = {
      root: null,
      rootMargin: '-70px 0px -40% 0px',
      threshold: 0.1,
    };

    const handleIntersect: IntersectionObserverCallback = (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (entry.target.id === 'categories') {
            setActiveSection('categories');
          } else if (entry.target.id === 'trainers') {
            setActiveSection('trainers');
          }
        }
      });
    };

    const observer = new IntersectionObserver(handleIntersect, observerOptions);

    const categoriesEl = document.getElementById('categories');
    const trainersEl = document.getElementById('trainers');

    if (categoriesEl) observer.observe(categoriesEl);
    if (trainersEl) observer.observe(trainersEl);

    const handleScroll = () => {
      if (window.scrollY < 200) {
        setActiveSection('home');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname]);

  // Derive active states based on current route and visible viewport section
  const currentPath = location.pathname;

  const isCategoriesActive =
    currentPath === '/categories' || (currentPath === '/' && activeSection === 'categories');

  const isTrainersActive =
    currentPath === '/trainers' || (currentPath === '/' && activeSection === 'trainers');

  const isHomeActive =
    currentPath === '/' &&
    (activeSection === 'home' || (!activeSection && !isCategoriesActive && !isTrainersActive));

  const isCoursesActive = currentPath === '/courses' || currentPath.startsWith('/courses/');

  const isBundlesActive = currentPath === '/bundles' || currentPath.startsWith('/bundles/');

  const isItemActive = (id: NavItem['id']) => {
    switch (id) {
      case 'home':
        return isHomeActive;
      case 'courses':
        return isCoursesActive;
      case 'bundles':
        return isBundlesActive;
      case 'categories':
        return isCategoriesActive;
      case 'trainers':
        return isTrainersActive;
      default:
        return false;
    }
  };

  const handleNavClick = (item: NavItem) => {
    setMobileOpen(false);
    if (item.id === 'home' && location.pathname === '/' && location.hash) {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    } else if (item.isSection && location.pathname === '/') {
      const sectionId = item.to.replace('/#', '');
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    }
  };

  const isLoggedInAdmin = adminHydrated && admin;
  const isLoggedInCustomer = customerHydrated && customer;

  const renderAccountActions = (stacked = false) => {
    const buttonWidth = stacked ? 'w-full' : '';

    if (isLoggedInAdmin) {
      return (
        <>
          <Link to="/admin" className={`btn-secondary ${buttonWidth} px-4 py-2`}>
            {admin.name}
          </Link>
          <button
            type="button"
            onClick={() => logout.mutate()}
            className={`btn-ghost ${buttonWidth}`}
          >
            Logout
          </button>
        </>
      );
    }

    if (isLoggedInCustomer) {
      return (
        <>
          <Link to="/portal" className={`btn-secondary ${buttonWidth} px-4 py-2`}>
            My Learning
          </Link>
          <button
            type="button"
            onClick={() => customerLogout.mutate()}
            className={`btn-ghost ${buttonWidth}`}
          >
            Logout
          </button>
        </>
      );
    }

    return (
      <>
        <Link to="/portal/login" className={`btn-secondary ${buttonWidth} px-4 py-2`}>
          Student Login
        </Link>
        <Link to="/courses" className={`btn-primary ${buttonWidth} px-5 py-2.5`}>
          Start Learning
        </Link>
      </>
    );
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ease-standard ${
        scrolled
          ? 'border-b border-slate-200/80 bg-white/85 shadow-soft backdrop-blur-xl'
          : 'border-b border-transparent bg-white/60 backdrop-blur-sm'
      }`}
    >
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Tech Tycoon Academy home">
          <BrandMark className="h-14 w-14 rounded-card text-sm" />
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Tech Tycoon <span className="text-gradient-brand">Academy</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = isItemActive(item.id);
            return (
              <Link
                key={item.id}
                to={item.to}
                onClick={() => handleNavClick(item)}
                className={navClass(active)}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId={reducedMotion ? undefined : 'header-active'}
                    className="absolute -bottom-0.5 left-0 h-0.5 w-full rounded-full bg-gradient-blue-cyan"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">{renderAccountActions()}</div>

        <button
          type="button"
          className="btn-ghost -mr-2 px-2 md:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span className="relative flex h-5 w-6 flex-col justify-center gap-1.5">
            <span
              className={`block h-0.5 w-6 rounded-full bg-slate-700 transition-transform duration-200 ${
                mobileOpen ? 'translate-y-2 rotate-45' : ''
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded-full bg-slate-700 transition-opacity duration-200 ${
                mobileOpen ? 'opacity-0' : ''
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded-full bg-slate-700 transition-transform duration-200 ${
                mobileOpen ? '-translate-y-2 -rotate-45' : ''
              }`}
            />
          </span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            id="mobile-nav"
            initial={reducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-xl md:hidden"
          >
            <nav className="container-page flex flex-col gap-1 py-4" aria-label="Mobile">
              {NAV_ITEMS.map((item) => {
                const active = isItemActive(item.id);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    onClick={() => handleNavClick(item)}
                    className={`rounded-soft px-3 py-2.5 text-sm font-medium transition-colors ${
                      active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
                {renderAccountActions(true)}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
