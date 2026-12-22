import { Link } from 'react-router-dom';
import './Logo.css';

interface LogoProps {
  /** `light` sits on the dark colophon band (footer). */
  tone?: 'dark' | 'light';
}

/**
 * ROOTS wordmark. Instrument Serif, as in the reference's name plate, with a
 * fine ink specimen sprig standing in for the botanical plate mark.
 */
export default function Logo({ tone = 'dark' }: LogoProps) {
  return (
    <Link to="/" className={`logo logo--${tone}`} aria-label="ROOTS — home">
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none" role="presentation" focusable="false">
          <path
            d="M16 27.5V11"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M16 14.5c0-4.6 3-7.6 8.2-8-.2 4.9-3.2 7.9-8.2 8Z"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M16 19.2c0-3.9-2.6-6.5-7.4-6.9.2 4.2 2.8 6.8 7.4 6.9Z"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinejoin="round"
            opacity="0.8"
          />
          <path
            d="M11.6 27.5h8.8"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.6"
          />
        </svg>
      </span>
      <span className="logo__wordmark">ROOTS</span>
    </Link>
  );
}
