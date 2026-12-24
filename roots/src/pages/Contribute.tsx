import { Link } from 'react-router-dom';
import ContributionForm from '../components/contribute/ContributionForm';
import './Contribute.css';

/**
 * /contribute — contribute a cultural account to the atlas.
 *
 * The form sends to the backend configured in `src/config/apiConfig.ts`
 * (see `src/services/contributionService.ts`). What arrives
 * is preserved verbatim and stored unverified, pending review — this page
 * says so wherever a submission could be mistaken for an endorsement.
 */
export default function Contribute() {
  return (
    <div className="contribute">
      <div className="page">
        <header className="contribute__head">
          <p className="section-label">Contribute</p>
          <h1 className="contribute__title">
            Add a story to <em>the atlas</em>
          </h1>
          <p className="contribute__lede">
            A tale, a festival, a dish, a working practice — if it belongs to a place and
            a people, it belongs here. Tell it in its original language, say how you know
            it, and attach what you can. Your words are preserved exactly as you enter
            them, with the credit you choose.
          </p>

          <ul className="contribute__principles" aria-label="How submissions are handled">
            <li>
              <strong>Preserved as received</strong> — your wording, your language, your
              attribution stay attached to the record.
            </li>
            <li>
              <strong>Contributor-stated provenance</strong> — how you know the story is
              stored as your statement, not as a verdict by ROOTS.
            </li>
            <li>
              <strong>Automatic review</strong> — accounts that pass the checks appear in Inventory
              as unverified. If changes are needed, ROOTS explains what to revise.
            </li>
          </ul>

          <p className="contribute__crosslink">
            Already in the archive?{' '}
            <Link to="/inventory">Browse the Cultural Inventory</Link> or{' '}
            <Link to="/explore">search it</Link> before adding something new.
          </p>
        </header>

        <ContributionForm />
      </div>
    </div>
  );
}
