import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './DeskLamp.css';

/**
 * A bell-shaped pendant lamp hanging on a thin cord over the authentication
 * card. Purely decorative (`aria-hidden`, nothing focusable), and entirely
 * self-contained: it owns its lit state, its swing, and its beam geometry.
 *
 * Lit state is derived, never toggled, and detected with listeners added
 * alongside the form's own handlers (which are untouched):
 * - the pointer is over the stage (lamp head or card),
 * - any form control has focus,
 * - any field holds text — checked on input/change and polled, so browser
 *   autofill (which fires no input event) lights the lamp too,
 * - or the lamp itself is being pressed/tapped.
 * The lamp tells the card it is lit by toggling the card's `data-lamp`
 * attribute, which the existing card styles already react to.
 *
 * Hovering or tapping the shade strikes the bell: the lamp swings from the
 * top of its cord and settles. At rest it sways ±2°. All motion stops under
 * `prefers-reduced-motion` (see DeskLamp.css).
 *
 * Beam geometry is driven by `--beam-width` / `--beam-height` custom
 * properties measured here from the card, so the cone always lands on the
 * page it is lighting, at any card size.
 */

const TEXT_INPUT_TYPES = new Set(['', 'text', 'email', 'password', 'search', 'tel', 'url', 'number']);

function formHasText(form: HTMLFormElement): boolean {
  const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input, textarea, select',
  );
  return Array.from(fields).some((el) => {
    if (el.tagName === 'INPUT' && !TEXT_INPUT_TYPES.has(el.type.toLowerCase())) return false;
    return el.value.trim().length > 0;
  });
}

export default function DeskLamp() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [strikeId, setStrikeId] = useState(0);

  const conditions = useRef({ hover: false, focus: false, text: false, pressed: false });
  const lastStrike = useRef(0);

  const sync = useCallback(() => {
    const s = conditions.current;
    setOn(s.hover || s.focus || s.text || s.pressed);
  }, []);

  const strike = useCallback(() => {
    const now = Date.now();
    // Touch fires pointerenter just before pointerdown; strike only once.
    if (now - lastStrike.current < 400) return;
    lastStrike.current = now;
    setStrikeId((n) => n + 1);
  }, []);

  /* ---- Beam geometry, measured from the card ---------------------------- */
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const stage = root.closest<HTMLElement>('.auth__stage');
    const card = stage?.querySelector<HTMLElement>('.auth__card');
    if (!card) return;

    const measure = () => {
      const cardWidth = card.getBoundingClientRect().width;
      const lift = parseFloat(getComputedStyle(card).getPropertyValue('--auth-lift')) || 0;
      const lampH = root.getBoundingClientRect().height || 132;

      const cardHeight = card.getBoundingClientRect().height;
      // A 32deg half-angle cone is 0.625 x its length wide at the far end, so
      // size the box to contain it plus the feathering blur. On narrow screens
      // the throw is cut short so the beam fades before the form's lower half.
      const compact = window.matchMedia('(max-width: 640px)').matches;
      const throwRatio = compact ? 0.34 : 0.62;
      const beamHeight = Math.round(lift + lampH * 0.86 + cardHeight * throwRatio);
      const beamWidth = Math.round(
        compact
          ? Math.min(window.innerWidth, Math.max(cardWidth * 1.1, beamHeight * 1.42))
          : Math.max(cardWidth * 1.24, beamHeight * 1.42),
      );

      root.style.setProperty('--beam-width', `${beamWidth}px`);
      root.style.setProperty('--beam-height', `${beamHeight}px`);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  /* ---- Lit-state detection: listeners added alongside the form's own ---- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const stage = root.closest<HTMLElement>('.auth__stage') ?? root.parentElement;
    const form = stage?.querySelector<HTMLFormElement>('form') ?? null;
    const card = stage?.querySelector<HTMLElement>('.auth__card') ?? null;
    const s = conditions.current;

    const refreshText = () => {
      const hasText = form ? formHasText(form) : false;
      if (hasText !== s.text) {
        s.text = hasText;
        sync();
      }
    };
    const onEnter = () => {
      s.hover = true;
      sync();
      refreshText();
    };
    const onLeave = () => {
      s.hover = false;
      sync();
    };
    const onFocusIn = () => {
      s.focus = true;
      sync();
      refreshText();
    };
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && form?.contains(next))) {
        s.focus = false;
        sync();
      }
    };
    const onInput = () => refreshText();
    const onPointerUp = () => {
      if (s.pressed) {
        s.pressed = false;
        sync();
      }
    };

    stage?.addEventListener('mouseenter', onEnter);
    stage?.addEventListener('mouseleave', onLeave);
    form?.addEventListener('focusin', onFocusIn);
    form?.addEventListener('focusout', onFocusOut);
    form?.addEventListener('input', onInput);
    form?.addEventListener('change', onInput);
    window.addEventListener('pointerup', onPointerUp);

    refreshText();
    // Autofill sets values with no input event; polling catches it (and any
    // other silent change) within half a second.
    const poll = window.setInterval(refreshText, 500);

    return () => {
      stage?.removeEventListener('mouseenter', onEnter);
      stage?.removeEventListener('mouseleave', onLeave);
      form?.removeEventListener('focusin', onFocusIn);
      form?.removeEventListener('focusout', onFocusOut);
      form?.removeEventListener('input', onInput);
      form?.removeEventListener('change', onInput);
      window.removeEventListener('pointerup', onPointerUp);
      window.clearInterval(poll);
      card?.removeAttribute('data-lamp');
    };
  }, [sync]);

  /* ---- Tell the card the lamp is lit (existing card styles react) ------- */
  useEffect(() => {
    const stage = rootRef.current?.closest<HTMLElement>('.auth__stage');
    const card = stage?.querySelector<HTMLElement>('.auth__card');
    if (!card) return;
    if (on) card.setAttribute('data-lamp', 'true');
    else card.removeAttribute('data-lamp');
  }, [on]);

  return (
    <div className="lamp" ref={rootRef} aria-hidden="true" data-on={on}>
      {/* The cone of light. Radiates from the bulb as a conic gradient so its
          edges are true rays from a point, feathered by a radial mask. Stays
          put while the lamp swings; paints over the card, never blocks it. */}
      <span className="lamp__cone">
        <span className="lamp__cone-hot" />
      </span>

      {/* Sway (rest) and strike (hover/tap) nested on one pivot: the top of
          the cord, `--cord-ext` above the lamp head. */}
      <span className="lamp__sway">
        <span className={`lamp__swing${strikeId > 0 ? ' is-striking' : ''}`} key={strikeId}>
          {/* Thin suspension cord, fading as it runs up off the page. */}
          <span className="lamp__cord" />

          {/* Warm spill centred on the bulb; travels with the swinging head. */}
          <span className="lamp__glow" />

          {/* Bell shade, rim and bulb. The shade itself takes pointer events
              so it can be hovered and tapped; every light layer ignores them. */}
          <span
            className="lamp__shade"
            onPointerEnter={strike}
            onPointerDown={() => {
              conditions.current.pressed = true;
              sync();
              strike();
            }}
          >
            <svg viewBox="0 0 200 106" fill="none" role="presentation" focusable="false">
              {/* Finial knob and collar where the cord meets the shade. */}
              <circle cx="100" cy="5" r="4.5" fill="#3a342c" stroke="#2b2721" strokeWidth="1" />
              <path d="M90 8h20l3 8h-26Z" fill="#463c30" stroke="#2b2721" strokeWidth="1.2" />
              {/* Bell body — a narrow neck swelling to a gently flared rim. */}
              <path
                d="M86 16C58 28 30 54 18 82c-5 10 4 16 18 16h128c14 0 23-6 18-16C170 54 142 28 114 16Z"
                fill="url(#lamp-shade-grad)"
                stroke="#2b2721"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              {/* Interior, seen slightly from below. */}
              <ellipse
                cx="100"
                cy="95"
                rx="74"
                ry="8"
                fill="url(#lamp-inside-grad)"
                stroke="#2b2721"
                strokeWidth="1.3"
              />
              {/* Fine ink highlights, as on the sketchbook plates. */}
              <path
                d="M92 22C66 42 44 66 32 88"
                stroke="#c9bda6"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.5"
              />
              <path
                d="M108 22C134 42 156 66 168 88"
                stroke="#241f19"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.45"
              />
              {/* Pull cord with a bead, hanging at the rim's right edge. */}
              <path d="M170 90v10" stroke="#2b2721" strokeWidth="1.1" />
              <circle cx="170" cy="103" r="2.6" fill="#3a342c" stroke="#2b2721" strokeWidth="0.8" />
              <defs>
                <linearGradient
                  id="lamp-shade-grad"
                  x1="100"
                  y1="16"
                  x2="100"
                  y2="98"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0" stopColor="#6a5a44" />
                  <stop offset="0.55" stopColor="#463c30" />
                  <stop offset="1" stopColor="#332b22" />
                </linearGradient>
                <radialGradient id="lamp-inside-grad" cx="0.5" cy="0.5" r="0.5">
                  <stop offset="0" stopColor="#7a6a52" />
                  <stop offset="1" stopColor="#3d342a" />
                </radialGradient>
              </defs>
            </svg>

            {/* The bulb sits just inside the rim and is where the cone originates. */}
            <span className="lamp__bulb" />
          </span>
        </span>
      </span>
    </div>
  );
}
