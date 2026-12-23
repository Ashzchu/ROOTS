import districtPoints from './indiaDistrictPoints.json';

function key(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^district of | district$/g, '');
}

const points = new Map<string, { district: string; lat: number; lng: number } | null>();
for (const row of districtPoints) {
  const [state, district, lat, lng] = row as [string, string, number, number];
  const id = key(state) + '/' + key(district);
  points.set(id, points.has(id) ? null : { district, lat, lng });
}

export function districtLocation(country: string, state: string, district: string, locality = '') {
  if (!['india', 'bharat', 'in'].includes(key(country))) return null;
  const [name, writtenState, ...extra] = (district.trim() || locality).split(',');
  if (extra.length || (writtenState && state && key(state) !== key(writtenState))) return null;
  return points.get(key(state || writtenState || '') + '/' + key(name)) ?? null;
}
