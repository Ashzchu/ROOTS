import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Container from '../ui/Container';
import Logo from '../ui/Logo';
import { primaryNav } from '../../data/navigation';
import { useAuthUser } from '../../services/authService';
import './Navbar.css';

/**
 * Top navigation bar.
 * Left: ROOTS wordmark. Right: Explore / Library / Contribute / Sign In.
 * Collapses into a toggleable panel below the tablet breakpoint.
 */
export default function Navbar() {
  const [isMenuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuthUser();

  // Close the mobile panel whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Escape closes the panel.
  useEffect(() => {
    if (!isMenuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  return (
    <header className="navbar">
      <Container className="navbar__inner">
        <Logo />

        <button
          type="button"
          className="navbar__toggle"
          aria-expanded={isMenuOpen}
          aria-controls="primary-navigation"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className={`navbar__toggle-bars${isMenuOpen ? ' is-open' : ''}`} aria-hidden="true" />
        </button>

        <nav
          id="primary-navigation"
          className={`navbar__nav${isMenuOpen ? ' is-open' : ''}`}
          aria-label="Primary"
        >
          <ul className="navbar__list">
            {primaryNav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      'navbar__link',
                      item.emphasis === 'accent' ? 'navbar__link--accent' : '',
                      isActive ? 'is-active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                  }
                >
                  {item.to === '/sign-in' && user ? 'Account' : item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </header>
  );
}
