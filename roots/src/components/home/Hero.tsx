import Button from '../ui/Button';
import './Hero.css';

/**
 * Homepage hero.
 *
 * Layout follows the reference's hero: a full-height centred column, a tracked
 * uppercase kicker above a very large Instrument Serif headline, botanical
 * specimens pinned to the lower corners, and a breathing scroll cue.
 */
export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-heading">
      {/* Delicate botanical specimens, as in the reference's lower corners. */}
      <img
        className="hero__botany hero__botany--left"
        src="/sketchbook/botany-left.webp"
        alt=""
        aria-hidden="true"
      />
      <img
        className="hero__botany hero__botany--right"
        src="/sketchbook/botany-right.webp"
        alt=""
        aria-hidden="true"
      />

      <p className="hero__kicker animate-ink">
        Folklore · Traditions · Living Memory
      </p>

      <h1 id="hero-heading" className="hero__heading animate-rise">
        Every Place
        <br />
        <em>Has a Story.</em>
      </h1>

      <p className="hero__description animate-rise">
        ROOTS is a digital cultural heritage platform where people explore the world
        through its folklore, traditions and collective memories. Discover stories
        preserved by locals, travellers, historians and elders, and contribute the
        cultural knowledge that might otherwise disappear.
      </p>

      <div className="hero__actions animate-rise">
        <Button to="/explore" variant="primary" size="lg">
          Explore the World
        </Button>
        <Button to="/contribute" variant="secondary" size="lg">
          Contribute a Story
        </Button>
      </div>

      {/* Painted divider grounding the column, then a scroll cue. */}
      <div className="rule rule--short hero__rule" aria-hidden="true" />

      <button
        type="button"
        className="hero__down"
        aria-label="Scroll to the next section"
        onClick={() =>
          document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' })
        }
      >
        <svg viewBox="0 0 44 22" width="34" height="17" fill="none" aria-hidden="true">
          <polyline
            points="3,3 22,11 41,3"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="3,11 22,19 41,11"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </section>
  );
}
