import type { Category } from './categories';

/**
 * Build the SVG markup for a marker of a given category shape.
 *
 * Shapes are distinct per category so the map does not depend on colour alone.
 * Drawn as fine ink outlines with a muted pigment fill, matching the
 * sketchbook's illustration style.
 */
export function markerSvg(category: Category, size = 26): string {
  const s = size;
  const c = s / 2;
  const r = s * 0.34;
  const stroke = Math.max(1.1, s * 0.06);
  const fill = category.color;
  const ink = category.ink;

  const common = `fill="${fill}" stroke="${ink}" stroke-width="${stroke}" stroke-linejoin="round"`;
  const sheen = `fill="rgba(255,252,244,0.22)"`;

  let body = '';

  switch (category.shape) {
    case 'circle': {
      body = `<circle cx="${c}" cy="${c}" r="${r}" ${common}/>`;
      break;
    }
    case 'diamond': {
      body = `<path d="M${c} ${c - r * 1.15} L${c + r * 1.05} ${c} L${c} ${c + r * 1.15} L${c - r * 1.05} ${c} Z" ${common}/>`;
      break;
    }
    case 'triangle': {
      const h = r * 1.25;
      body = `<path d="M${c} ${c - h} L${c + h * 0.92} ${c + h * 0.78} L${c - h * 0.92} ${c + h * 0.78} Z" ${common}/>`;
      break;
    }
    case 'square': {
      const a = r * 0.92;
      body = `<rect x="${c - a}" y="${c - a}" width="${a * 2}" height="${a * 2}" rx="${s * 0.045}" ${common}/>`;
      break;
    }
    case 'hexagon': {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const ang = (Math.PI / 3) * i - Math.PI / 2;
        return `${(c + Math.cos(ang) * r * 1.08).toFixed(2)},${(c + Math.sin(ang) * r * 1.08).toFixed(2)}`;
      }).join(' ');
      body = `<polygon points="${pts}" ${common}/>`;
      break;
    }
    case 'star': {
      const outer = r * 1.22;
      const inner = r * 0.52;
      const pts = Array.from({ length: 10 }, (_, i) => {
        const rad = i % 2 === 0 ? outer : inner;
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        return `${(c + Math.cos(ang) * rad).toFixed(2)},${(c + Math.sin(ang) * rad).toFixed(2)}`;
      }).join(' ');
      body = `<polygon points="${pts}" ${common}/>`;
      break;
    }
  }

  // A small highlight so the shape reads as a pin rather than a flat glyph.
  const highlight = `<circle cx="${(c - r * 0.3).toFixed(2)}" cy="${(c - r * 0.32).toFixed(2)}" r="${(r * 0.3).toFixed(2)}" ${sheen}/>`;

  // Paper-coloured halo behind the shape keeps it legible over dense linework.
  const halo = `<circle cx="${c}" cy="${c}" r="${(r * 1.5).toFixed(2)}" fill="rgba(251,247,238,0.88)"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true">${halo}${body}${highlight}</svg>`;
}
