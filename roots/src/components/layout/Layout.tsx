import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import RouteMeta from './RouteMeta';

/**
 * App shell: painted paper ground, skip link, navbar, routed page content and
 * footer. The wash sits behind everything, as in the reference.
 *
 * `key={pathname}` on the wrapper remounts the routed content on every
 * navigation, which replays the CSS entrance animation — a page settling onto
 * the desk. Reduced-motion users get the instant swap instead.
 */
export default function Layout() {
  const location = useLocation();

  return (
    <>
      <RouteMeta />
      <div className="wash" aria-hidden="true" />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="app-main">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
