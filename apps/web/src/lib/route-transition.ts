/**
 * Route prefixes whose layout renders its own inner `PageTransition`
 * (DashboardLayout, PortalLayout).
 */
const NESTED_LAYOUT_PREFIXES = ['/admin', '/dashboard', '/portal'];

/**
 * Routes that share a prefix with a nested layout but are NOT rendered inside
 * it — they hang directly off RootLayout and keep their own transition.
 */
const STANDALONE_ROUTES = new Set(['/portal/login']);

/**
 * The key RootLayout should give its page transition.
 *
 * A `key` change unmounts and remounts everything beneath it. Because
 * RootLayout's transition wraps the `<Outlet/>`, keying it on the full pathname
 * tore down the whole admin/portal shell — header, navigation and Suspense
 * boundary — on every sub-route click, which reads as a full page reload.
 *
 * Collapsing those pathnames to their layout prefix keeps the shell mounted and
 * lets the layout's own inner transition animate just the content area.
 * Public routes still key on the full pathname, so they animate per page.
 *
 *   /courses          -> /courses
 *   /courses/react    -> /courses/react   (animates)
 *   /admin/courses    -> /admin
 *   /admin/customers  -> /admin           (same key: no remount)
 *   /portal/login     -> /portal/login    (outside PortalLayout)
 */
export function routeTransitionKey(pathname: string): string {
  if (STANDALONE_ROUTES.has(pathname)) {
    return pathname;
  }

  const layout = NESTED_LAYOUT_PREFIXES.find(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  return layout ?? pathname;
}
