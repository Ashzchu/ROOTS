import type { CategoryId } from '../../map/categories';
import { categoryById } from '../../map/categories';
import './CategoryArt.css';

/**
 * Hand-drawn category illustrations for the Cultural Inventory.
 *
 * Each plate is an inline SVG in the sketchbook manner — ink linework with a
 * loose, doubled stroke where the pen would have lingered, a wash of the
 * category's own pigment, and a wobbly ground line. Shapes echo the atlas
 * markers (circle, diamond, triangle, square, hexagon, star) so the shelf
 * and the map speak the same visual language without copying a pin.
 *
 * Decorative by design: every plate is `aria-hidden`, and the accessible
 * name always comes from the link text around it.
 */

interface CategoryArtProps {
  categoryId: CategoryId;
  className?: string;
}

const EARTH = '#9a6a3e';

export default function CategoryArt({ categoryId, className = '' }: CategoryArtProps) {
  const cat = categoryById[categoryId];
  const ink = cat.ink;
  const wash = cat.color;

  const strokeProps = {
    fill: 'none',
    stroke: ink,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      className={`category-art ${className}`.trim()}
      viewBox="0 0 340 200"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {/* Wobbly ground every plate stands on */}
      <path
        d="M14 176 C 70 170, 120 180, 175 174 S 285 170, 326 176"
        {...strokeProps}
        strokeWidth={1.6}
        opacity={0.55}
      />

      {categoryId === 'folklore' && (
        <g>
          {/* Crescent moon and scattered stars */}
          <path
            d="M52 26 C 38 38, 36 58, 50 72 C 38 74, 24 66, 20 50 C 16 34, 28 20, 44 18 C 48 18, 52 21, 52 26 Z"
            fill={wash}
            fillOpacity={0.3}
            stroke={ink}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path d="M92 30 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z" fill={wash} stroke={ink} strokeWidth={1.2} />
          <circle cx="118" cy="58" r="2.4" fill={ink} />
          <circle cx="76" cy="84" r="2" fill={ink} opacity={0.7} />
          <circle cx="132" cy="24" r="1.8" fill={ink} opacity={0.7} />

          {/* The story-tree: a scribbled canopy over a bent trunk */}
          <path
            d="M232 172 C 230 146, 236 128, 230 104 C 226 88, 216 78, 204 70 M233 118 C 250 104, 268 100, 282 92 M234 100 C 222 86, 208 80, 196 76"
            {...strokeProps}
          />
          <circle cx="240" cy="66" r="34" fill={wash} fillOpacity={0.16} stroke={ink} strokeWidth={1.8} />
          <circle cx="216" cy="78" r="20" fill="none" stroke={ink} strokeWidth={1.4} opacity={0.75} />
          <circle cx="266" cy="76" r="18" fill="none" stroke={ink} strokeWidth={1.4} opacity={0.75} />
          {/* Hanging lantern-fruit in the branches */}
          <circle cx="224" cy="88" r="4" fill={EARTH} stroke={ink} strokeWidth={1.1} />
          <circle cx="258" cy="62" r="4" fill={EARTH} stroke={ink} strokeWidth={1.1} />
          <circle cx="272" cy="96" r="3.4" fill={wash} stroke={ink} strokeWidth={1.1} />
          {/* Roots, and the path away from the tree */}
          <path d="M222 172 C 210 176, 200 176, 190 174 M244 172 C 254 178, 264 178, 274 175" {...strokeProps} strokeWidth={1.5} opacity={0.8} />
          <path d="M238 174 C 220 182, 196 184, 172 182" {...strokeProps} strokeWidth={1.5} strokeDasharray="1 7" opacity={0.8} />
          {/* A small house the tales are told in */}
          <path d="M96 176 V146 L122 128 L148 146 V176" fill={wash} fillOpacity={0.14} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
          <path d="M118 176 V158 h12 v18" {...strokeProps} strokeWidth={1.6} />
          <circle cx="136" cy="152" r="3" fill={EARTH} stroke={ink} strokeWidth={1} />
        </g>
      )}

      {categoryId === 'festivals' && (
        <g>
          {/* Bunting strung across the top */}
          <path d="M12 28 C 90 62, 250 62, 328 26" {...strokeProps} strokeWidth={1.8} />
          {[46, 88, 132, 176, 220, 264, 302].map((x, i) => {
            const y = 38 + Math.sin((x / 340) * Math.PI) * 20;
            return (
              <path
                key={x}
                d={`M${x - 11} ${y} L${x + 11} ${y} L${x} ${y + 22} Z`}
                fill={i % 2 ? EARTH : wash}
                fillOpacity={0.55}
                stroke={ink}
                strokeWidth={1.3}
                strokeLinejoin="round"
              />
            );
          })}
          {/* Lanterns on drops */}
          {[70, 170, 270].map((x) => (
            <g key={x}>
              <path d={`M${x} ${52 + Math.sin((x / 340) * Math.PI) * 14} v14`} stroke={ink} strokeWidth={1.4} />
              <path
                d={`M${x} ${66 + Math.sin((x / 340) * Math.PI) * 14} c 14 8, 14 24, 0 34 c -14 -10, -14 -26, 0 -34 Z`}
                fill={wash}
                fillOpacity={0.35}
                stroke={ink}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
              <path d={`M${x - 8} ${82 + Math.sin((x / 340) * Math.PI) * 14} h16`} stroke={ink} strokeWidth={1.2} />
            </g>
          ))}
          {/* Festival drum, centre stage */}
          <ellipse cx="170" cy="140" rx="34" ry="9" fill={wash} fillOpacity={0.3} stroke={ink} strokeWidth={1.8} />
          <path d="M136 140 C 138 158, 142 166, 170 170 C 198 166, 202 158, 204 140" fill={wash} fillOpacity={0.16} stroke={ink} strokeWidth={1.8} />
          <path d="M140 150 C 160 156, 180 156, 200 150" {...strokeProps} strokeWidth={1.3} opacity={0.75} />
          <path d="M150 126 l-14 -12 M190 126 l14 -12" {...strokeProps} strokeWidth={1.6} />
          <circle cx="134" cy="112" r="3" fill={EARTH} stroke={ink} strokeWidth={1} />
          <circle cx="206" cy="112" r="3" fill={EARTH} stroke={ink} strokeWidth={1} />
          {/* Falling diamond confetti */}
          <path d="M96 120 l5 7 -5 7 -5 -7 Z" fill={wash} stroke={ink} strokeWidth={1} />
          <path d="M246 128 l5 7 -5 7 -5 -7 Z" fill={EARTH} stroke={ink} strokeWidth={1} />
          <circle cx="120" cy="148" r="2.2" fill={ink} />
          <circle cx="224" cy="154" r="2.2" fill={ink} />
        </g>
      )}

      {categoryId === 'traditions' && (
        <g>
          {/* Low sun arc behind the dancers */}
          <path d="M92 96 C 120 52, 220 52, 248 96" fill={wash} fillOpacity={0.18} stroke={ink} strokeWidth={1.7} />
          <circle cx="170" cy="58" r="13" fill={wash} fillOpacity={0.35} stroke={ink} strokeWidth={1.7} />
          {/* Three dancers, hands joined — robes as triangles */}
          {[
            { x: 118, phase: 0 },
            { x: 170, phase: 6 },
            { x: 222, phase: 0 },
          ].map(({ x, phase }) => (
            <g key={x}>
              <circle cx={x} cy={102 + phase} r="9" fill={wash} fillOpacity={0.3} stroke={ink} strokeWidth={1.8} />
              <path
                d={`M${x} ${112 + phase} C ${x - 4} ${128 + phase}, ${x - 16} 148, ${x - 20} 172 L${x + 20} 172 C ${x + 16} 148, ${x + 4} ${128 + phase}, ${x} ${112 + phase} Z`}
                fill={wash}
                fillOpacity={0.18}
                stroke={ink}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
            </g>
          ))}
          <path d="M108 122 C 132 112, 150 116, 162 126 C 178 114, 196 112, 214 124 C 224 118, 230 118, 236 122" {...strokeProps} strokeWidth={1.7} />
          {/* Patterned hem band */}
          <path d="M100 172 h140" stroke={ink} strokeWidth={1} opacity={0.5} />
          {[112, 136, 160, 184, 208, 232].map((x) => (
            <path key={x} d={`M${x} 172 l6 -8 6 8`} fill="none" stroke={ink} strokeWidth={1.2} opacity={0.8} />
          ))}
          <path d="M52 132 c10 -8, 22 -8, 30 -2 M258 130 c10 -6, 22 -6, 30 2" {...strokeProps} strokeWidth={1.4} opacity={0.7} />
        </g>
      )}

      {categoryId === 'arts' && (
        <g>
          {/* Woven panel behind, left */}
          <rect x="44" y="44" width="96" height="118" rx="3" fill={wash} fillOpacity={0.14} stroke={ink} strokeWidth={1.8} />
          {[68, 92, 116].map((y) =>
            [68, 92, 116].map((x) => (
              <path
                key={`${x}-${y}`}
                d={`M${x} ${y - 11} L${x + 11} ${y} L${x} ${y + 11} L${x - 11} ${y} Z`}
                fill="none"
                stroke={ink}
                strokeWidth={1.3}
                opacity={0.85}
              />
            )),
          )}
          <path d="M44 58 h96 M44 148 h96" stroke={EARTH} strokeWidth={1.6} />
          {/* Fringe */}
          {[56, 76, 96, 116, 128].map((x) => (
            <path key={x} d={`M${x} 162 v10`} stroke={ink} strokeWidth={1.3} opacity={0.8} />
          ))}
          {/* The made vessel, centre-right */}
          <path
            d="M206 62 h36 M214 62 c0 14, -4 20, -12 28 c-12 12, -16 22, -14 38 c2 24, 18 40, 36 42 c18 -2, 34 -18, 36 -42 c2 -16, -2 -26, -14 -38 c-8 -8, -12 -14, -12 -28 Z"
            fill={wash}
            fillOpacity={0.22}
            stroke={ink}
            strokeWidth={1.9}
            strokeLinejoin="round"
          />
          <path d="M196 118 c16 8, 36 8, 52 0 M192 140 c18 8, 42 8, 60 0" {...strokeProps} strokeWidth={1.3} opacity={0.8} />
          <path d="M210 96 l6 8 6 -8 6 8 6 -8" fill="none" stroke={EARTH} strokeWidth={1.5} />
          {/* Brush and a confident stroke */}
          <path d="M272 52 C 288 78, 296 104, 298 132" {...strokeProps} strokeWidth={2.4} />
          <path d="M268 44 C 276 42, 284 46, 286 54 C 280 58, 270 54, 268 44 Z" fill={wash} fillOpacity={0.5} stroke={ink} strokeWidth={1.4} />
          <path d="M258 150 C 282 138, 306 140, 322 152" {...strokeProps} strokeWidth={2} opacity={0.85} />
          <circle cx="292" cy="92" r="3" fill={EARTH} stroke={ink} strokeWidth={1} />
        </g>
      )}

      {categoryId === 'cuisine' && (
        <g>
          {/* Steam, drawn as slow handwriting */}
          <path d="M148 62 C 140 50, 156 42, 148 30 C 142 22, 150 16, 146 8" {...strokeProps} strokeWidth={1.7} opacity={0.8} />
          <path d="M172 60 C 164 48, 180 40, 172 28 C 166 20, 174 14, 170 6" {...strokeProps} strokeWidth={1.7} opacity={0.8} />
          <path d="M196 62 C 188 50, 204 42, 196 30 C 190 22, 198 16, 194 8" {...strokeProps} strokeWidth={1.7} opacity={0.8} />
          {/* The serving bowl */}
          <path
            d="M96 104 C 100 142, 128 164, 170 166 C 212 164, 240 142, 244 104 Z"
            fill={wash}
            fillOpacity={0.28}
            stroke={ink}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path d="M86 104 h168" {...strokeProps} strokeWidth={2.2} />
          <ellipse cx="170" cy="104" rx="84" ry="10" fill="none" stroke={ink} strokeWidth={1.4} opacity={0.75} />
          <path d="M104 128 C 136 140, 204 140, 236 128" {...strokeProps} strokeWidth={1.3} opacity={0.75} />
          <path d="M140 166 h60" {...strokeProps} strokeWidth={2} />
          {/* A citrus half and grain beside the bowl */}
          <circle cx="76" cy="152" r="15" fill={wash} fillOpacity={0.35} stroke={ink} strokeWidth={1.7} />
          <path d="M76 140 v24 M64 146 l24 12 M88 146 l-24 12" stroke={ink} strokeWidth={1.1} opacity={0.8} />
          <path d="M272 100 C 262 122, 264 146, 276 164 M272 100 C 284 118, 288 140, 284 160" {...strokeProps} strokeWidth={1.5} />
          {[108, 122, 136, 150].map((y) => (
            <g key={y}>
              <path d={`M268 ${y} c-10 -2, -16 -8, -18 -16 M280 ${y - 4} c10 -4, 14 -10, 14 -18`} {...strokeProps} strokeWidth={1.3} opacity={0.85} />
            </g>
          ))}
          {/* Spoon resting on the table line */}
          <path d="M238 172 C 258 168, 276 172, 292 168" {...strokeProps} strokeWidth={1.6} />
          <ellipse cx="300" cy="166" rx="9" ry="5" transform="rotate(-14 300 166)" fill="none" stroke={ink} strokeWidth={1.4} />
        </g>
      )}

      {categoryId === 'oral' && (
        <g>
          {/* Voice arcs radiating from a spoken star */}
          <path
            d="M170 44 l5 12 12 3 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -3 Z"
            fill={wash}
            fillOpacity={0.4}
            stroke={ink}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
          {[26, 44, 62].map((r) => (
            <g key={r} fill="none" stroke={ink} strokeLinecap="round">
              <path d={`M${170 - r * 0.88} ${62 - r * 0.62} A ${r} ${r} 0 0 1 ${170 - r * 0.88} ${62 + r * 0.62}`} strokeWidth={1.8} opacity={0.9 - r * 0.008} />
              <path d={`M${170 + r * 0.88} ${62 - r * 0.62} A ${r} ${r} 0 0 0 ${170 + r * 0.88} ${62 + r * 0.62}`} strokeWidth={1.8} opacity={0.9 - r * 0.008} />
            </g>
          ))}
          <circle cx="92" cy="46" r="2.4" fill={ink} />
          <circle cx="250" cy="42" r="2.4" fill={ink} />
          <circle cx="262" cy="84" r="2" fill={ink} opacity={0.7} />
          <circle cx="82" cy="88" r="2" fill={ink} opacity={0.7} />
          {/* The open book the voice settles into */}
          <path
            d="M170 118 C 146 104, 116 102, 92 112 L92 162 C 116 152, 146 154, 170 168 C 194 154, 224 152, 248 162 L248 112 C 224 102, 194 104, 170 118 Z"
            fill={wash}
            fillOpacity={0.18}
            stroke={ink}
            strokeWidth={1.9}
            strokeLinejoin="round"
          />
          <path d="M170 118 V168" {...strokeProps} strokeWidth={1.5} />
          <path d="M104 124 C 124 118, 144 120, 160 128 M104 138 C 124 132, 144 134, 160 142 M104 152 C 124 146, 144 148, 160 156" {...strokeProps} strokeWidth={1.2} opacity={0.7} />
          <path d="M180 128 C 196 120, 216 118, 236 124 M180 142 C 196 134, 216 132, 236 138 M180 156 C 196 148, 216 146, 236 152" {...strokeProps} strokeWidth={1.2} opacity={0.7} />
          {/* Listeners: three small heads along the ground line */}
          {[120, 170, 220].map((x) => (
            <g key={x}>
              <circle cx={x} cy="186" r="4" fill="none" stroke={ink} strokeWidth={1.2} opacity={0.75} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

/**
 * A botanical corner sprig — the plate-mark reused at card corners.
 * Rotated by CSS for each corner; purely decorative.
 */
export function BotanicalCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`botanical-corner ${className}`.trim()}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6 58 C 20 40, 36 24, 56 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M18 44 C 12 38, 12 30, 17 24 C 23 29, 23 38, 18 44 Z" fill="currentColor" opacity="0.55" />
      <path d="M30 32 C 24 26, 24 18, 29 12 C 35 17, 35 26, 30 32 Z" fill="currentColor" opacity="0.55" />
      <path d="M42 21 C 37 16, 37 9, 41 4 C 46 8, 46 16, 42 21 Z" fill="currentColor" opacity="0.55" />
      <path d="M24 40 C 30 34, 38 34, 43 38 C 38 44, 30 45, 24 40 Z" fill="currentColor" opacity="0.35" />
      <circle cx="56" cy="12" r="2.4" fill="currentColor" opacity="0.8" />
    </svg>
  );
}
