import Button from './Button';
import './PlaceholderPage.css';

interface PlaceholderPageProps {
  /** Small tracked label above the title, e.g. "Explore". */
  label?: string;
  title: string;
  description: string;
}

/**
 * Shell for routes that exist in the navigation but are not built yet.
 * Keeps the nav honest without implementing the feature.
 */
export default function PlaceholderPage({
  label = 'Coming soon',
  title,
  description,
}: PlaceholderPageProps) {
  return (
    <section className="page placeholder" aria-labelledby="placeholder-title">
      <div className="placeholder__copy">
        <p className="section-label placeholder__label">{label}</p>

        <h1 id="placeholder-title" className="placeholder__title">
          {title}
        </h1>

        <p className="placeholder__description">{description}</p>

        <div className="placeholder__actions">
          <Button to="/" variant="primary">
            Back to home
          </Button>
          <Button to="/contribute" variant="secondary">
            Contribute a Story
          </Button>
        </div>
      </div>

      <img
        className="placeholder__specimen"
        src="/sketchbook/botany-right.webp"
        alt=""
        aria-hidden="true"
      />
    </section>
  );
}
