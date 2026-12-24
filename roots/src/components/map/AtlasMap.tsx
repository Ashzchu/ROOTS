import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { StoryRecord } from '../../services/folkloreService';
import type { CategoryId } from '../../map/categories';
import { categoryById } from '../../map/categories';
import { markerSvg } from '../../map/markerSvg';
import { countryLabelPoints, stateLabelPoints } from '../../map/labelPoints';
import './AtlasMap.css';

const htmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const escapeText = (value: string) => value.replace(/[&<>]/g, ch => htmlEntities[ch]);

/** World → country → state → district → village. */
export type DrillLevel = 'world' | 'country' | 'state' | 'district' | 'village';

export interface DrillPath {
  country?: string;
  state?: string;
  district?: string;
  village?: string;
}

interface AtlasMapProps {
  stories: StoryRecord[];
  /** Visible categories (filtered). */
  activeCategories: Set<CategoryId>;
  /** Current drill path — drives which boundary layer is shown. */
  path: DrillPath;
  onPathChange: (path: DrillPath) => void;
  /** Story to highlight (from search). */
  highlightedId: string | null;
  selectedId: string | null;
  onSelect: (story: StoryRecord | null) => void;
}

/** The window we frame at "world" scale. */
const WORLD_BOUNDS = L.latLngBounds([-56, -168], [74, 172]);

/** Zoom thresholds at which more detail is revealed. */
const SHOW_COUNTRY_LABELS = 2.4;
const SHOW_STATES = 3.1;
const SHOW_STATE_LABELS = 4.2;
const SHOW_DISTRICTS = 5.2;
const SHOW_VILLAGE_LABELS = 7.0;

/* Each level of detail gives way to the next, so labels never pile up:
   country → state → district, then village names take over at 7.0. */
const HIDE_STATE_LABELS_AT = 7.0;
const HIDE_DISTRICTS_AT = 7.0;

type CountryFeature = {
  properties?: { name?: string };
};

/**
 * The interactive 2D atlas.
 *
 * Leaflet with bundled Natural Earth geometry — real coastlines, real country
 * and state boundaries, no tile server and no satellite imagery. Nothing here
 * is a static image: every line is a vector path drawn from GeoJSON.
 *
 * Drill-down is map-driven: click a country to enter it, click a state, click
 * a district, then click a village pin. Detail accumulates with zoom.
 */
export default function AtlasMap({
  stories,
  activeCategories,
  path,
  onPathChange,
  highlightedId,
  selectedId,
  onSelect,
}: AtlasMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    land?: L.GeoJSON;
    countries?: L.GeoJSON;
    states?: L.GeoJSON;
    labels?: L.LayerGroup;
    districts?: L.LayerGroup;
    pins?: L.LayerGroup;
    highlight?: L.LayerGroup;
  }>({});
  /** Bounds of every country feature, keyed by name, for zoom-to-country. */
  const countryBounds = useRef<Map<string, L.LatLngBounds>>(new Map());

  const [geo, setGeo] = useState<{ land?: any; countries?: any; states?: any }>({});
  const [zoomLevel, setZoomLevel] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);


  /**
   * Where to centre a pin so the info panel doesn't cover it.
   *
   * On wide screens the panel docks to the right; on narrow screens it docks to
   * the bottom. Offsetting the target point by half the covered share of the
   * viewport keeps the pin in the visible part of the map.
   */
  const focusPoint = useCallback((lat: number, lng: number, zoom: number) => {
    const map = mapRef.current;
    if (!map) return { center: [lat, lng] as [number, number], zoom };

    const size = map.getSize();
    // The panel docks right above 720px and bottom below it (see StoryPanel.css).
    const dockedRight =
      typeof window !== 'undefined' &&
      !window.matchMedia('(max-width: 720px)').matches;

    let dx = 0;
    let dy = 0;
    // Offsetting the *centre* in the opposite direction to the panel moves the
    // pin clear of it: right of the pin for a right-docked panel, below it for
    // a bottom-docked one.
    if (dockedRight) {
      const panelWidth = Math.min(330, size.x - 44);
      dx = panelWidth * 0.55;
    } else {
      dy = size.y * 0.2;
    }

    const point = map.project([lat, lng], zoom).add(L.point(dx, dy));
    const center = map.unproject(point, zoom);
    return { center: [center.lat, center.lng] as [number, number], zoom };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Load the bundled boundary data once                                  */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [land, countries, states] = await Promise.all([
          fetch('/geo/land-50m.geojson').then((r) => {
            if (!r.ok) throw new Error('land');
            return r.json();
          }),
          fetch('/geo/countries-50m.geojson').then((r) => {
            if (!r.ok) throw new Error('countries');
            return r.json();
          }),
          fetch('/geo/states-50m.geojson').then((r) => {
            if (!r.ok) throw new Error('states');
            return r.json();
          }),
        ]);
        if (cancelled) return;
        setGeo({ land, countries, states });
        setLoading(false);
      } catch {
        if (cancelled) return;
        setLoadError('Could not load the map boundaries.');
        setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Create the map                                                      */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [22, 12],
      zoom: 2,
      minZoom: 0.5,
      maxZoom: 11,
      zoomControl: false,
      attributionControl: false,
      worldCopyJump: true,
      maxBounds: [
        [-88, -200],
        [88, 200],
      ],
      maxBoundsViscosity: 0.8,
      doubleClickZoom: false,
      wheelPxPerZoomLevel: 110,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      fadeAnimation: true,
      preferCanvas: false,
    });

    mapRef.current = map;

    /* The world must always fit, whatever the frame. But the "fit" zoom falls
       to well under 1 on a narrow phone, so the floor and the framing are both
       derived from the container rather than hard-coded. */
    const refit = () => {
      const fit = map.getBoundsZoom(WORLD_BOUNDS, false);
      map.setMinZoom(Math.min(fit, 2));
      const current = map.getZoom();
      // Only pull the view back when the user is sitting at world scale.
      if (Math.abs(current - map.getMinZoom()) < 0.1 || current < fit) {
        map.fitBounds(WORLD_BOUNDS, { animate: false });
      }
    };
    refit();

    const onResize = () => refit();
    map.on('resize', onResize);

    L.control
      .attribution({ prefix: false, position: 'bottomleft' })
      .addAttribution('Boundaries: Natural Earth · District locations: <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">geoBoundaries</a> · Places: <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a> · Drawing: ROOTS')
      .addTo(map);

    setZoomLevel(map.getZoom());
    map.on('zoomend', () => setZoomLevel(map.getZoom()));

    return () => {
      map.off('resize', onResize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Land: one clean coastline beneath the political boundaries           */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geo.land) return;

    if (layersRef.current.land) {
      map.removeLayer(layersRef.current.land);
    }

    const layer = L.geoJSON(geo.land, {
      style: () => ({
        color: 'rgba(43,39,33,0.5)',
        weight: 0.8,
        fillColor: '#e8dfcc',
        fillOpacity: 1,
        interactive: false,
      }),
    } as any);

    layer.addTo(map);
    layer.bringToBack();
    layersRef.current.land = layer;
  }, [geo.land]);

  /* ------------------------------------------------------------------ */
  /* Countries: always drawn, click to enter a country                    */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geo.countries) return;

    if (layersRef.current.countries) {
      map.removeLayer(layersRef.current.countries);
    }

    const bounds = countryBounds.current;
    bounds.clear();

    const layer = L.geoJSON(geo.countries, {
      style: (feature: CountryFeature | undefined) => {
        const name = feature?.properties?.name;
        const active = !!path.country && name === path.country;
        const dimmed = !!path.country && !active;
        // The land layer carries the fill; countries contribute only ink, so
        // the plate reads as line-work rather than blocks of colour.
        return {
          color: active ? '#7a5230' : dimmed ? 'rgba(43,39,33,0.16)' : 'rgba(43,39,33,0.44)',
          weight: active ? 1.5 : 0.7,
          fillColor: '#e2cba6',
          fillOpacity: active ? 0.85 : 0.002,
          interactive: true,
        };
      },
      onEachFeature: (feature: CountryFeature, lyr: L.Layer) => {
        const name = feature?.properties?.name;
        if (!name) return;
        bounds.set(name, (lyr as L.Polygon).getBounds());

        const hasStories = stories.some((s) => s.country === name);

        (lyr as L.Path).bindTooltip(name, {
          sticky: true,
          direction: 'top',
          offset: [0, -6],
          className: 'atlas-tip atlas-tip--place',
          opacity: 1,
        });

        lyr.on('mouseover', () => {
          (lyr as L.Path).setStyle({ fillColor: '#e6d6b6', fillOpacity: 0.3, weight: 1.1 });
        });
        lyr.on('mouseout', () => {
          const selected = !!path.country && name === path.country;
          (lyr as L.Path).setStyle({
            fillColor: '#e2cba6',
            fillOpacity: selected ? 0.85 : 0.002,
            weight: selected ? 1.5 : 0.7,
          });
        });
        lyr.on('click', () => {
          if (!hasStories) return;
          const b = bounds.get(name);
          onSelect(null);
          onPathChange({ country: name });
          if (b) map.flyToBounds(b, { duration: 0.9, padding: [26, 26] });
        });
      },
    } as any);

    layer.addTo(map);
    layer.bringToBack();
    layersRef.current.land?.bringToBack();
    layersRef.current.countries = layer;
  }, [geo.countries, path.country, stories, onPathChange, onSelect]);

  /* ------------------------------------------------------------------ */
  /* States: drawn only inside the country you have entered               */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geo.states) return;

    const existing = layersRef.current.states;
    if (existing) {
      map.removeLayer(existing);
      layersRef.current.states = undefined;
    }

    const countryName = path.country;
    const showStates = !!countryName && (zoomLevel ?? 2) >= SHOW_STATES;
    if (!countryName || !showStates) return;

    const features = geo.states.features.filter(
      (f: any) => f.properties?.country === countryName,
    );
    if (!features.length) return;

    const layer = L.geoJSON(
      { type: 'FeatureCollection', features } as any,
      {
        style: (feature: CountryFeature | undefined) => {
          const name = feature?.properties?.name;
          const active = !!path.state && name === path.state;
          // Fill gets lighter the closer you get, so the plate stays line-work
          // rather than a flat colour block at street scale.
          const fade = Math.max(0.3, 0.62 - Math.max(0, (zoomLevel ?? 3) - 3) * 0.06);
          return {
            color: active ? '#7a5230' : 'rgba(43,39,33,0.34)',
            weight: active ? 1.3 : 0.6,
            fillColor: active ? '#e5cfab' : '#e3d8c0',
            fillOpacity: active ? fade + 0.16 : fade,
            interactive: true,
          };
        },
        onEachFeature: (feature: CountryFeature, lyr: L.Layer) => {
          const name = feature?.properties?.name;
          if (!name) return;
          const hasStories = stories.some(
            (s) => s.country === countryName && s.state === name,
          );

          (lyr as L.Path).bindTooltip(name, {
            sticky: true,
            direction: 'top',
            offset: [0, -6],
            className: 'atlas-tip atlas-tip--place',
            opacity: 1,
          });

          lyr.on('mouseover', () => {
            (lyr as L.Path).setStyle({ fillColor: '#e9d8b8', weight: 1 });
          });
          lyr.on('mouseout', () => {
            (lyr as L.Path).setStyle({
              fillColor: path.state && name === path.state ? '#e5cfab' : '#e3d8c0',
              weight: path.state && name === path.state ? 1.3 : 0.6,
            });
          });
          lyr.on('click', (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e);
            if (!hasStories) return;
            const b = (lyr as L.Polygon).getBounds();
            onSelect(null);
            onPathChange({ country: countryName, state: name });
            if (b.isValid()) map.flyToBounds(b, { duration: 0.9, padding: [20, 20] });
          });
        },
      } as any,
    );

    layer.addTo(map);
    if (layersRef.current.countries) {
      layer.bringToFront();
      layersRef.current.countries.bringToBack();
    }
    layersRef.current.land?.bringToBack();
    layersRef.current.states = layer;
  }, [geo.states, path.country, path.state, zoomLevel, stories, onPathChange, onSelect]);

  /* ------------------------------------------------------------------ */
  /* Labels, districts, pins — all rebuilt when the view or data changes  */
  /* ------------------------------------------------------------------ */
  const rebuildOverlays = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const z = map.getZoom();

    /* ---- text labels: country → state → village ---- */
    if (layersRef.current.labels) {
      map.removeLayer(layersRef.current.labels);
    }
    const labels = L.layerGroup();

    if (z >= SHOW_COUNTRY_LABELS && z < SHOW_STATE_LABELS + 1.4 && !path.state) {
      const names = new Set(stories.map((s) => s.country));
      for (const name of names) {
        const point = countryLabelPoints[name];
        if (!point) continue;
        labels.addLayer(
          L.marker(point, {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: 'atlas-label atlas-label--country',
              html: `<span>${escapeText(name)}</span>`,
              iconSize: [0, 0],
            }),
          }),
        );
      }
    }

    if (z >= SHOW_STATE_LABELS && z < HIDE_STATE_LABELS_AT && path.country) {
      const inCountry = stories.filter((s) => s.country === path.country);
      const seen = new Set<string>();
      for (const s of inCountry) {
        if (seen.has(s.state)) continue;
        seen.add(s.state);
        const point = stateLabelPoints[`${s.country}|${s.state}`];
        if (!point) continue;
        labels.addLayer(
          L.marker(point, {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
              className: 'atlas-label atlas-label--state',
              html: `<span>${escapeText(s.state)}</span>`,
              iconSize: [0, 0],
            }),
          }),
        );
      }
    }

    labels.addTo(map);

    /* Country labels are declared in a stable order, then placed greedily:
       a label that would collide with one already placed is dropped. This is
       what keeps the world view legible instead of a pile of overlapping type. */
    const placed: { x: number; y: number; w: number; h: number }[] = [];

    // Pins claim their space first: a place name is easier to lose than a pin.
    for (const s of stories) {
      const pt = map.latLngToContainerPoint([s.lat, s.lng]);
      placed.push({ x: pt.x - 16, y: pt.y - 16, w: 32, h: 32 });
    }

    labels.eachLayer((layer) => {
      const el = (layer as L.Marker).getElement();
      const span = el?.querySelector('span') as HTMLElement | null;
      if (!el || !span) return;
      const pt = map.latLngToContainerPoint((layer as L.Marker).getLatLng());
      const w = span.offsetWidth;
      const h = span.offsetHeight;
      const box = { x: pt.x - w / 2, y: pt.y - h / 2, w, h };
      const pad = 6;
      const clash = placed.some(
        (b) =>
          box.x < b.x + b.w + pad &&
          box.x + box.w + pad > b.x &&
          box.y < b.y + b.h + pad &&
          box.y + box.h + pad > b.y,
      );
      if (clash) {
        el.style.display = 'none';
      } else {
        placed.push(box);
      }
    });

    /* ---- districts: the level between state and village ---- */
    if (layersRef.current.districts) {
      map.removeLayer(layersRef.current.districts);
    }
    const districts = L.layerGroup();

    if (z >= SHOW_DISTRICTS && z < HIDE_DISTRICTS_AT && path.state) {
      const groups = new Map<string, StoryRecord[]>();
      for (const s of stories) {
        if (s.country !== path.country || s.state !== path.state) continue;
        const list = groups.get(s.district) ?? [];
        list.push(s);
        groups.set(s.district, list);
      }

      for (const [district, list] of groups) {
        const lat = list.reduce((a, s) => a + s.lat, 0) / list.length;
        const lng = list.reduce((a, s) => a + s.lng, 0) / list.length;
        const active = path.district === district;

        const marker = L.marker([lat, lng], {
          interactive: true,
          keyboard: false,
          zIndexOffset: -50,
          icon: L.divIcon({
            className: `atlas-district${active ? ' atlas-district--active' : ''}`,
            html: `<button class="atlas-district__name" type="button">${escapeText(district)}</button>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        });

        marker.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          onPathChange({
            country: path.country,
            state: path.state,
            district,
          });
          const { center, zoom } = focusPoint(lat, lng, Math.max(map.getZoom(), 7));
          map.flyTo(center, zoom, { duration: 0.9 });
        });

        districts.addLayer(marker);
      }
    }

    districts.addTo(map);
    layersRef.current.districts = districts;
  }, [stories, path.country, path.state, path.district, onPathChange, focusPoint]);

  /* ------------------------------------------------------------------ */
  /* Pins: always shown, filtered by category, highlighted on selection  */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (layersRef.current.pins) {
      map.removeLayer(layersRef.current.pins);
    }
    const group = L.layerGroup();
    layersRef.current.pins = group;

    const visible = stories.filter((s) => activeCategories.has(s.category));

    /* Marker size follows zoom, so a world view stays readable on a phone and
       close views get the full-detail stamp. */
    const z = map.getZoom();
    const size = z < 1.6 ? 17 : z < 2.4 ? 21 : z < 4 ? 26 : 30;

    for (const story of visible) {
      const cat = categoryById[story.category];
      const label = story.mapLabel || (story.locationPrecision === 'district' ? story.district : story.village);

      const icon = L.divIcon({
        className: 'atlas-pin',
        html: `<span class="atlas-pin__halo"></span><span class="atlas-pin__art">${markerSvg(cat, size)}</span><span class="atlas-pin__village">${escapeText(label)}</span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([story.lat, story.lng], {
        icon,
        riseOnHover: true,
        zIndexOffset: 100,
        keyboard: false,
        title: `${label} — ${story.title}${story.locationPrecision === 'district' ? ' (approximate district location)' : story.locationPrecision === 'nearby' ? ' (nearby city)' : ''}`,
      });

      // Leaflet builds the icon element only once the marker is on the map, so
      // state classes are applied from the 'add' handler.
      marker.on('add', () => {
        const el = marker.getElement();
        if (!el) return;
        el.classList.add('atlas-pin--interactive');
        if (story.id === selectedId) el.classList.add('atlas-pin--selected');
        if (story.id === highlightedId) el.classList.add('atlas-pin--highlight');
        // Village names appear once you are close enough to read them.
        if (map.getZoom() >= SHOW_VILLAGE_LABELS) {
          el.classList.add('atlas-pin--labelled');
        }
      });

      // Hover: village name and story title.
      marker.bindTooltip(
        `<span class="atlas-tip__village">${escapeText(story.village)}</span><span class="atlas-tip__title">${escapeText(story.title)}</span>`,
        {
          direction: 'top',
          offset: [0, -18],
          className: 'atlas-tip',
          opacity: 1,
        },
      );

      marker.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        onSelect(story);
      });

      marker.addTo(group);
    }

    group.addTo(map);
  }, [stories, activeCategories, onSelect, selectedId, highlightedId, zoomLevel]);

  /* ------------------------------------------------------------------ */
  /* Reveal more detail as you zoom                                      */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    rebuildOverlays();
  }, [rebuildOverlays, zoomLevel]);

  /* ------------------------------------------------------------------ */
  /* Navigate when the drill path changes                                */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const p = path;

    const targets = stories.filter((s) => {
      if (p.country && s.country !== p.country) return false;
      if (p.state && s.state !== p.state) return false;
      if (p.district && s.district !== p.district) return false;
      if (p.village && s.village !== p.village) return false;
      return true;
    });

    if (p.village) {
      const story = targets[0];
      if (story) {
        const { center, zoom } = focusPoint(story.lat, story.lng, 7.2);
        map.flyTo(center, zoom, { duration: 1.1 });
      }
      return;
    }

    if (p.district) {
      const pts = targets.map((s) => [s.lat, s.lng] as [number, number]);
      if (pts.length) {
        map.flyToBounds(L.latLngBounds(pts).pad(1.6), { duration: 1.0 });
      }
      return;
    }

    if (p.state) {
      const pts = targets.map((s) => [s.lat, s.lng] as [number, number]);
      if (pts.length) {
        map.flyToBounds(L.latLngBounds(pts).pad(2.2), { duration: 1.0 });
      }
      return;
    }

    if (p.country) {
      const b = countryBounds.current.get(p.country);
      if (b) map.flyToBounds(b, { duration: 1.0, padding: [26, 26] });
      return;
    }

    map.flyToBounds(WORLD_BOUNDS, { duration: 1.0 });
    // `geo.countries` is in the deps on purpose: if a country is selected before
    // the boundary data has arrived (e.g. arriving from Search), the bounds are
    // not known yet and the view has to be framed again once they are.
  }, [path, stories, focusPoint, geo.countries]);

  /* ------------------------------------------------------------------ */
  /* Controls                                                            */
  /* ------------------------------------------------------------------ */
  const zoomIn = () => mapRef.current?.zoomIn(0.5);
  const zoomOut = () => mapRef.current?.zoomOut(0.5);
  const reset = () => {
    onSelect(null);
    onPathChange({});
    mapRef.current?.flyToBounds(WORLD_BOUNDS, { duration: 1.0 });
  };

  const crumb = (label: string, next: DrillPath, current = false) =>
    current ? (
      <span className="atlas__crumb atlas__crumb--current">{label}</span>
    ) : (
      <button
        key={label}
        type="button"
        className="atlas__crumb"
        onClick={() => {
          if (!next.country) onSelect(null);
          onPathChange(next);
        }}
      >
        {label}
      </button>
    );

  const panelOpen = selectedId !== null;

  return (
    <div className={`atlas${panelOpen ? ' atlas--panel-open' : ''}`}>
      <div
        className="atlas__canvas"
        ref={containerRef}
        data-zoom={zoomLevel === null ? undefined : zoomLevel.toFixed(2)}
      >
        <span className="atlas__frame" aria-hidden="true" />
      </div>

      {loading && (
        <p className="atlas__status" role="status">
          Unrolling the atlas…
        </p>
      )}
      {loadError && (
        <p className="atlas__status atlas__status--error" role="alert">
          {loadError}
        </p>
      )}

      <div className="atlas__controls">
        <button
          type="button"
          className="atlas__control"
          onClick={zoomIn}
          aria-label="Zoom in"
          title="Zoom in"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          className="atlas__control"
          onClick={zoomOut}
          aria-label="Zoom out"
          title="Zoom out"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 8h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          className="atlas__control"
          onClick={reset}
          aria-label="Reset view"
          title="Reset view"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2.5 8a5.5 5.5 0 1 1 1.8 4.1M2.5 12V8h4"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <nav className="atlas__path" aria-label="Location within the atlas">
        {crumb('World', {}, !path.country)}
        {path.country && (
          <>
            <span className="atlas__crumb-sep" aria-hidden="true">›</span>
            {crumb(path.country, { country: path.country }, !path.state)}
          </>
        )}
        {path.state && (
          <>
            <span className="atlas__crumb-sep" aria-hidden="true">›</span>
            {crumb(
              path.state,
              { country: path.country, state: path.state },
              !path.district,
            )}
          </>
        )}
        {path.district && (
          <>
            <span className="atlas__crumb-sep" aria-hidden="true">›</span>
            {crumb(
              path.district,
              { country: path.country, state: path.state, district: path.district },
              !path.village,
            )}
          </>
        )}
        {path.village && (
          <>
            <span className="atlas__crumb-sep" aria-hidden="true">›</span>
            {crumb(path.village, path, true)}
          </>
        )}
      </nav>
    </div>
  );
}
