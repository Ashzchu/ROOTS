import { Link } from 'react-router-dom';
import { homeSections } from '../../data/home';
import './PurposeSections.css';

/**
 * The three pillars of ROOTS — Discover, Preserve, Understand.
 *
 * Each is a plate-and-copy spread that alternates side down the page, the way
 * a sketchbook alternates its recto and verso leaves.
 */
export default function PurposeSections() {
  return (
    <div className="pillars">
      {homeSections.map((section, i) => (
        <section
          key={section.id}
          id={section.id}
          className="page pillar"
          data-flip={i % 2 === 1}
          aria-labelledby={`${section.id}-title`}
        >
          <div className="pillar__copy">
            <p className="pillar__label">
              <span className="pillar__index" aria-hidden="true">
                {section.index}
              </span>
              <span className="section-label">{section.label}</span>
            </p>

            <h2 id={`${section.id}-title`} className="pillar__title">
              {section.title}
            </h2>

            <p className="pillar__body">{section.body}</p>

            <ul className="pillar__points">
              {section.points.map((point) => (
                <li key={point.label} className="pillar__point">
                  {point.separator && (
                    <span className="pillar__sep" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {point.label}
                </li>
              ))}
            </ul>

            <Link to={section.cta.to} className="pillar__cta">
              {section.cta.label}
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.5 8h11M9 3.5 13.5 8 9 12.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>

          <figure className="pillar__plate">
            <div className="pillar__art">
              <img src={section.image} alt={section.alt} loading="lazy" />
            </div>
          </figure>
        </section>
      ))}
    </div>
  );
}
