import { consensusNote } from '../../data/home';
import './ConsensusNote.css';

/**
 * A short, plain-spoken caveat: agreement among accounts is evidence of a
 * shared narrative, not of what actually happened. Deliberately quiet and
 * compact so it reads as an aside rather than a fourth pillar.
 */
export default function ConsensusNote() {
  return (
    <aside className="page consensus" aria-labelledby="consensus-title">
      <div className="consensus__inner">
        <div className="consensus__head">
          <p className="consensus__label">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.1" />
              <path
                d="M10 6.2v4.6"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <circle cx="10" cy="13.9" r="0.85" fill="currentColor" />
            </svg>
            {consensusNote.label}
          </p>

          <h2 id="consensus-title" className="consensus__title">
            {consensusNote.title}
          </h2>
        </div>

        <p className="consensus__body">{consensusNote.body}</p>
      </div>
    </aside>
  );
}
