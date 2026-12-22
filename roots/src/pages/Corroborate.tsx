import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AccountPicker, { MAX_SELECTED } from '../components/corroboration/AccountPicker';
import AnalysisResults from '../components/corroboration/AnalysisResults';
import {
  archiveAccounts,
  submissionAccount,
  type AccountOption,
} from '../corroboration/accounts';
import {
  fetchAIStatus,
  fetchAnalyses,
  fetchAnalysis,
  runAnalysis,
} from '../services/corroborationService';
import { fetchPublicSubmissions } from '../services/contributionService';
import {
  CLASSIFICATION_META,
  type AIStatus,
  type AnalysisResult,
  type AnalysisSummary,
  type ClassificationId,
} from '../corroboration/types';
import './Corroborate.css';

const CLASSIFICATION_ORDER: ClassificationId[] = [
  'uncorroborated',
  'corroborated-folklore',
  'cultural-practice',
  'documented-heritage',
  'contested-narrative',
  'historical-claim',
];

/**
 * /corroborate — AI-assisted folklore corroboration.
 *
 * Select accounts (archive tellings, versions, community submissions, or
 * pasted accounts), optionally take keyword-overlap suggestions, then
 * run a real AI comparison against the configured endpoint. The result
 * classifies the *relationship between accounts* — similarities,
 * common elements, conflicts, independence — and writes a consolidated
 * summary that never replaces the originals, which are preserved in
 * full beneath it.
 *
 * Cultural consensus is not historical proof: multiple accounts agreeing
 * attests a narrative as folklore; it does not establish that narrated
 * events happened. Every result is labelled unverified.
 */
export default function Corroborate() {
  const [searchParams] = useSearchParams();
  const [options, setOptions] = useState<AccountOption[]>(() => archiveAccounts());
  const [selected, setSelected] = useState<string[]>(() => {
    const requested = (searchParams.get('accounts') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const known = new Set(archiveAccounts().map((o) => o.refId));
    return requested.filter((r) => known.has(r)).slice(0, MAX_SELECTED);
  });
  const [aiStatus, setAiStatus] = useState<AIStatus | null>(null);
  /* Set once the status check has answered (or failed): `aiStatus === null`
     alone cannot distinguish "still checking" from "unreachable". */
  const [aiChecked, setAiChecked] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [recent, setRecent] = useState<AnalysisSummary[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  /* AI configuration status + recent analyses + community submissions. */
  useEffect(() => {
    let cancelled = false;
    fetchAIStatus().then((s) => {
      if (!cancelled) {
        setAiStatus(s);
        setAiChecked(true);
      }
    });
    fetchAnalyses().then((list) => {
      if (!cancelled) setRecent(list);
    });
    fetchPublicSubmissions().then((submissions) => {
      /* submissions simply won't be offered without the service */
      if (cancelled || !submissions.length) return;
      const subs = submissions.map(submissionAccount);
      setOptions((prev) => [...prev, ...subs]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (result) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result]);

  const selectedOptions = useMemo(
    () => selected.flatMap((ref) => options.filter((o) => o.refId === ref)),
    [selected, options],
  );

  const toggle = (refId: string) =>
    setSelected((prev) => {
      if (prev.includes(refId)) return prev.filter((r) => r !== refId);
      if (prev.length >= MAX_SELECTED) return prev;
      return [...prev, refId];
    });

  const addCustom = (option: AccountOption) => {
    setOptions((prev) => [...prev, option]);
    setSelected((prev) =>
      prev.length < MAX_SELECTED ? [...prev, option.refId] : prev,
    );
  };

  const onRun = async () => {
    if (running || selectedOptions.length === 0) return;
    setRunning(true);
    setError(null);
    const outcome = await runAnalysis(selectedOptions);
    setRunning(false);
    if (!outcome.ok) {
      setError({ code: outcome.code, message: outcome.message });
      return;
    }
    setResult(outcome.analysis);
    fetchAnalyses().then(setRecent);
  };

  const openStored = async (id: string) => {
    setError(null);
    const analysis = await fetchAnalysis(id);
    if (analysis) setResult(analysis);
    else
      setError({
        code: 'UNKNOWN',
        message: 'That stored comparison could not be loaded. Please try again.',
      });
  };

  return (
    <div className="corroborate">
      <div className="page">
        <header className="corroborate__head">
          <p className="section-label">Corroboration</p>
          <h1 className="corroborate__title">
            Same story, <em>told elsewhere?</em>
          </h1>
          <p className="corroborate__lede">
            Folklore travels. Compare independently contributed accounts side by side:
            the AI identifies what they share, where they differ or conflict, and how
            independent their sources really are — then writes a consolidated summary
            that sits <em>beside</em> the originals, never instead of them.
          </p>
          <p className="corroborate__rule" role="note">
            <strong>Cultural consensus is not historical proof.</strong> If many people
            report a mythical event or supernatural creature, that makes the story
            well-attested as folklore — it never makes the narrated event factually true.
            Every comparison here is labelled accordingly.
          </p>
        </header>

        {/* ---- how classifications work ---- */}
        <section aria-labelledby="corroborate-classes-title" className="corroborate__classes">
          <h2 id="corroborate-classes-title" className="section-label">
            The six classifications
          </h2>
          <ul className="corroborate__class-grid">
            {CLASSIFICATION_ORDER.map((id) => (
              <li key={id} className="corroborate__class-card">
                <span className="corroborate__class-name">{CLASSIFICATION_META[id].label}</span>
                <span className="corroborate__class-def">
                  {CLASSIFICATION_META[id].definition}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---- AI service status ---- */}
        {!aiChecked ? (
          <p className="corroborate__status corroborate__status--checking" role="status">
            Checking whether the AI service is connected…
          </p>
        ) : aiStatus === null ? (
          <div className="corroborate__status corroborate__status--off" role="alert">
            <p className="corroborate__status-title">Corroboration service unreachable</p>
            <p>
              ROOTS could not reach the corroboration service, so comparisons cannot run
              right now — and nothing has been analysed or stored. Your selected accounts
              are unchanged. Once the service is running again, reload this page to try.
              You can still browse accounts and use the keyword suggestions below.
            </p>
          </div>
        ) : aiStatus.aiConfigured ? (
          <p className="corroborate__status corroborate__status--on" role="status">
            AI connected — comparisons run on <strong>{aiStatus.model}</strong>
            {aiStatus.baseHost ? ` via ${aiStatus.baseHost}` : ''}. Results are stored as
            unverified analyses; originals are always preserved.
          </p>
        ) : (
          <div className="corroborate__status corroborate__status--off" role="alert">
            <p className="corroborate__status-title">AI service not configured yet</p>
            <p>
              No AI endpoint is connected to this build, so comparisons cannot run — and
              ROOTS will not substitute invented results. To enable them, point{' '}
              <code>VITE_API_BASE_URL</code> at a backend that offers corroboration (see{' '}
              <code>BACKEND_INTEGRATION.md</code>) — the AI provider itself is configured
              on that backend. You can still browse accounts and use the keyword
              suggestions below.
            </p>
          </div>
        )}

        <AccountPicker
          options={options}
          selected={selected}
          onToggle={toggle}
          onClear={() => setSelected([])}
          onAddCustom={addCustom}
        />

        <div className="corroborate__run">
          <button
            type="button"
            className="btn btn--primary btn--md"
            disabled={running || selected.length === 0}
            aria-busy={running}
            onClick={onRun}
          >
            {running
              ? 'AI is comparing the accounts…'
              : selected.length === 0
                ? 'Select accounts to compare'
                : `Compare ${selected.length} ${
                    selected.length === 1 ? 'account' : 'accounts'
                  } with AI`}
          </button>
          <p className="corroborate__run-note">
            The selected accounts are sent to the configured AI endpoint for this
            comparison. Withheld names are never sent or published. The result is stored
            as an unverified analysis alongside the untouched originals.
          </p>
        </div>

        {error && (
          <div className="corroborate__error" role="alert">
            <p className="corroborate__error-title">
              {error.code === 'AI_NOT_CONFIGURED'
                ? 'No comparison ran — AI not configured'
                : 'The comparison could not be completed'}
            </p>
            <p>{error.message}</p>
            <p className="corroborate__error-actions">
              <button
                type="button"
                className="btn btn--secondary btn--md"
                onClick={onRun}
                disabled={running || selected.length === 0}
              >
                Try again
              </button>
              <span>Your selection is unchanged.</span>
            </p>
          </div>
        )}

        {result && (
          <div ref={resultsRef} className="corroborate__results">
            <AnalysisResults analysis={result} />
          </div>
        )}

        {recent.length > 0 && (
          <section className="corroborate__recent" aria-labelledby="corroborate-recent-title">
            <h2 id="corroborate-recent-title" className="section-label">
              Recent comparisons
            </h2>
            <p className="corroborate__recent-note">
              Stored analyses, newest first. Reopening one shows the originals exactly as
              they were compared.
            </p>
            <ul className="corroborate__recent-list">
              {recent.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className="corroborate__recent-item"
                    onClick={() => openStored(a.id)}
                    aria-label={`Open stored comparison: ${a.accountTitles.join(', ')}`}
                  >
                    <span className="corroborate__recent-text">
                      <strong>{CLASSIFICATION_META[a.primaryClassification]?.label ?? a.primaryClassification}</strong>
                      <span>
                        {a.accountTitles.join(' · ')} — {a.accountCount} accounts,{' '}
                        {a.independentGroupCount} independent{' '}
                        {a.independentGroupCount === 1 ? 'group' : 'groups'}
                      </span>
                      <span>
                        {new Date(a.createdAt).toLocaleString([], {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {a.model} · overall confidence {a.overallConfidence}%
                      </span>
                    </span>
                    <span aria-hidden="true">Open →</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="corroborate__elsewhere" aria-labelledby="corroborate-elsewhere-title">
          <h2 id="corroborate-elsewhere-title" className="section-label">
            Keep exploring
          </h2>
          <p>
            Accounts live in the <Link to="/inventory">Cultural Inventory</Link>, can be{' '}
            <Link to="/search">searched</Link> by place, title, contributor or category, and
            are pinned on the <Link to="/explore">atlas</Link>. Heard a telling that is
            missing? <Link to="/contribute">Contribute it</Link> — independent accounts are
            what make corroboration meaningful.
          </p>
        </section>
      </div>
    </div>
  );
}
