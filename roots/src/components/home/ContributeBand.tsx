import Button from '../ui/Button';
import './ContributeBand.css';

/** Closing invitation to contribute, on the page's dark colophon band. */
export default function ContributeBand() {
  return (
    <section className="band" aria-labelledby="band-title">
      <img
        className="band__specimen"
        src="/sketchbook/botany-left.webp"
        alt=""
        aria-hidden="true"
      />

      <div className="page band__inner">
        <p className="band__label">Contribute</p>

        <h2 id="band-title" className="band__heading">
          The story only you <em>can tell</em>.
        </h2>

        <p className="band__body">
          A song your grandmother sang. A recipe no one wrote down. A festival that has
          changed three times in your lifetime. Add it to the atlas, in your own words,
          and let it reach the people who come next.
        </p>

        <div className="band__actions">
          <Button to="/contribute" variant="primary" size="lg">
            Contribute a Story
          </Button>
          <Button to="/explore" variant="secondary" size="lg">
            Explore the World
          </Button>
        </div>
      </div>
    </section>
  );
}
