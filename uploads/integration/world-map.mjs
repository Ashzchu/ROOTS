/**
 * Explore-page world map — RECONSTRUCTED.
 *
 * The original `integration/world-map.mjs` (a MapLibre GL map) was missing
 * from the uploaded bundle, as was the MapLibre library itself. This
 * replacement keeps the exact interface `app.js` calls —
 * `createWorldMap(places, onSelect)` returning `{ reset(), select(place, zoom) }`
 * — and renders into the page's existing `#live-map` stage (hiding the
 * `#flat-map` overview) using the project's own styles (`.pin`).
 *
 * Rendering: an equirectangular canvas graticule with HTML pins
 * (so pins stay keyboard-focusable buttons), drag-to-pan and wheel zoom.
 * Places without coordinates are skipped on the map (they still appear in
 * the directory list). No external tiles or libraries are required.
 *
 * Place coordinates come from the `latitude`/`longitude` fields the API
 * returns from `GET /api/places` (and `/api/map.geojson` mirrors them).
 */

export function createWorldMap(places, onSelect) {
  const container = document.getElementById('live-map');
  if (!container) throw new Error('Map container #live-map not found.');
  const flat = document.getElementById('flat-map');
  if (flat) flat.style.display = 'none';

  container.innerHTML = '';
  container.style.overflow = 'hidden';
  container.style.cursor = 'grab';
  container.style.touchAction = 'none';

  const canvas = document.createElement('canvas');
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const located = (places || []).filter(
    (p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude),
  );

  const view = { lon: 8, lat: 22, zoom: 1 };
  let selectedId = null;

  const pins = new Map();
  for (const place of located) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'pin';
    pin.title = `${place.name} — ${place.country}`;
    pin.setAttribute('aria-label', `Select ${place.name}`);
    if (place.gap) {
      pin.style.background = 'transparent';
      pin.style.borderColor = 'var(--accent, #4a6a52)';
    }
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      select(place, true);
      onSelect(place);
    });
    container.appendChild(pin);
    pins.set(place.id, { place, el: pin });
  }

  function metrics() {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 420;
    const k = Math.min(w / 360, h / 175) * view.zoom;
    return { w, h, k };
  }

  function project(lon, lat) {
    const { w, h, k } = metrics();
    return [w / 2 + (lon - view.lon) * k, h / 2 + (view.lat - lat) * k];
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const { w, h, k } = metrics();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(74,106,82,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let lon = -180; lon <= 180; lon += 30) {
      const [x] = project(lon, 0);
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let lat = -60; lat <= 90; lat += 30) {
      const [, y] = project(0, lat);
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    const [ex1, ey] = project(-180, 0);
    const [ex2] = project(180, 0);
    ctx.strokeStyle = 'rgba(74,106,82,0.35)';
    ctx.beginPath();
    ctx.moveTo(ex1, ey);
    ctx.lineTo(ex2, ey);
    ctx.stroke();

    for (const { place, el } of pins.values()) {
      const [x, y] = project(place.longitude, place.latitude);
      const offscreen = x < -24 || x > w + 24 || y < -24 || y > h + 24;
      el.style.display = offscreen ? 'none' : 'block';
      el.style.left = `${x - 9}px`;
      el.style.top = `${y - 9}px`;
      const active = place.id === selectedId;
      el.style.zIndex = active ? '5' : '3';
      el.style.boxShadow = active
        ? '0 0 0 4px rgba(180,86,47,0.35), 0 1px 5px #0c261e70'
        : '';
      el.classList.toggle('is-active', active);
    }
  }

  function select(place, zoom = true) {
    if (!place) return;
    selectedId = place.id;
    if (zoom && Number.isFinite(place.latitude) && Number.isFinite(place.longitude)) {
      view.lon = place.longitude;
      view.lat = Math.max(-60, Math.min(82, place.latitude));
      view.zoom = Math.max(view.zoom, 2.4);
    }
    draw();
  }

  function reset() {
    view.lon = 8;
    view.lat = 22;
    view.zoom = 1;
    draw();
  }

  /* Pan by dragging; click empty map clears nothing (selection stays). */
  let drag = null;
  container.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.pin')) return;
    drag = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat };
    container.setPointerCapture(e.pointerId);
    container.style.cursor = 'grabbing';
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const { k } = metrics();
    view.lon = drag.lon - (e.clientX - drag.x) / k;
    view.lat = Math.max(-65, Math.min(85, drag.lat + (e.clientY - drag.y) / k));
    draw();
  });
  const endDrag = () => {
    drag = null;
    container.style.cursor = 'grab';
  };
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);

  container.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      view.zoom = Math.max(1, Math.min(9, view.zoom * factor));
      draw();
    },
    { passive: false },
  );

  const resize = () => draw();
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(container);

  draw();
  return { reset, select };
}
