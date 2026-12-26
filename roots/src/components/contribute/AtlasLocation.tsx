import { useEffect, useState } from 'react';
import { apiConfig } from '../../config/apiConfig';
import { apiGet, apiPost } from '../../services/apiClient';
import type { ContributionValues } from '../../contributions/validation';

type Pin = {
  id: number; name: string; district: string; state: string; country: string;
  latitude: number; longitude: number; precision: 'city' | 'district' | 'nearby';
};
type Result = {
  status: 'matched' | 'ambiguous' | 'missing' | 'country' | 'error';
  match?: Pin;
  choices: Pin[];
};

function label(pin: Pin) {
  return [...new Set([pin.name, pin.district, pin.state, pin.country].filter(Boolean))].join(', ');
}

function CitySearch({ country, choose }: { country: string; choose: (p: Pin) => void }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Pin[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!text.trim()) return;
    let current = true;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ country, q: text.trim() });
      apiGet<Pin[]>('/api/atlas/cities?' + params)
        .then(rows => { if (current) setResults(rows); })
        .catch(() => { if (current) setFailed(true); });
    }, 300);
    return () => { current = false; window.clearTimeout(timer); };
  }, [country, text]);
  return <>
    <label className="contribution__label" htmlFor="atlas-city">Nearest listed city</label>
    <input id="atlas-city" type="search" className="contribution__input" value={text}
      placeholder="Start typing a nearby city" maxLength={120}
      onChange={e => { setText(e.target.value); setResults(undefined); setFailed(false); }}
      onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
    {failed && <p>City search is unavailable. Try typing again.</p>}
    {results?.length === 0 && <p>Try another spelling or a larger city nearby.</p>}
    {results?.map(p => <button className="atlas-choice" key={p.id} type="button"
      onClick={() => choose({ ...p, precision: 'nearby' })}>{label(p)} · {p.latitude.toFixed(3)}, {p.longitude.toFixed(3)}</button>)}
  </>;
}

export function useAtlasLocation({ country, state, district, village }: ContributionValues) {
  const key = JSON.stringify({ country, state, district, name: village });
  const active =
    apiConfig.isConfigured &&
    country.trim().length >= 2 &&
    Boolean(village.trim() || district.trim());
  const [response, setResponse] = useState<{ key: string; result: Result }>();
  const [selected, setSelected] = useState<Pin>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setSelected(undefined);
    setResponse(undefined);
    if (!active) return;
    let current = true;
    const timer = window.setTimeout(() => {
      apiPost<Result>('/api/atlas/resolve', { json: JSON.parse(key) })
        .then(result => { if (current) setResponse({ key, result }); })
        .catch(() => { if (current) setResponse({ key, result: { status: 'error', choices: [] } }); });
    }, 400);
    return () => { current = false; window.clearTimeout(timer); };
  }, [key, active, retry]);
  const result = response?.key === key ? response.result : undefined;
  const pin = result && (result.match ?? selected);
  const panel = active && <div id="contribution-map" className="contribution__draft-note atlas-match"
      tabIndex={-1} aria-live="polite">
    {!result ? 'Checking the Atlas…' : pin ? <>
      <strong>{pin.precision === 'nearby' ? 'Nearby city' : pin.precision === 'district' ? 'Approximate district pin' : 'City pin'}</strong>
      <div>{label(pin)} · {pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)}</div>
      {selected && <button type="button" className="contribution__draft-discard"
        onClick={() => setSelected(undefined)}>Change selection</button>}
    </> : result.status === 'error' ? <>
      Couldn’t check the Atlas. Your draft is safe.
      <button type="button" className="contribution__draft-discard" onClick={() => setRetry(v => v + 1)}>Retry</button>
    </> : result.status === 'country' ? 'Choose a country from the suggestions to find its cities.'
      : <>
        {result.status === 'ambiguous' && <>
          <strong>Several places share this name. Choose yours or enter a state.</strong>
          {result.choices.map(p => <button className="atlas-choice" key={p.id} type="button"
            onClick={() => setSelected(p)}>{label(p)} · {p.latitude.toFixed(3)}, {p.longitude.toFixed(3)}</button>)}
        </>}
        <p>Can’t find your place? Keep its real name above and mention it in your story. Choose the nearest listed city for an approximate pin.</p>
        <CitySearch key={key} country={country} choose={setSelected} />
      </>}
  </div>;
  return {
    panel,
    mapId: selected?.id,
    pending: active && !result,
    status: result?.status,
    needsChoice: active && !pin,
  };
}
