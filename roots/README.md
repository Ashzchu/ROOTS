# ROOTS

A cultural heritage preservation platform. This repository currently contains the
**frontend foundation** — a single-page application with a complete visual identity,
site shell, homepage and routable navigation.

## Visual identity

> Antique botanical sketchbook × elegant cultural atlas.

The design system is adapted from the registered ThreeUI reference
**`meng-to-sketchbook-landing-page`**, retrieved and inspected from
`https://threeui.com/source-code/meng-to-sketchbook-landing-page.json` (6 source files,
17 registered assets). The reference is a Singapore city sketchbook, so its palette and
composition are re-pointed at heritage material rather than copied wholesale.

### What was taken from the reference

| Reference element | How ROOTS uses it |
| --- | --- |
| `:root` palette — `--paper`, `--ink`, `--ink-soft`, `--hairline`, `--earth` | Base of `src/styles/tokens.css` |
| `bg-wash.jpg` + `.wash::after` gradient | Fixed painted paper ground behind every page |
| `--display` Instrument Serif / `--font` Newsreader | Headings and body throughout, self-hosted |
| `.top` bar — translucent parchment, blur, masked lower edge | `Navbar` scrim |
| `.hero` — full `100svh` centred column, `.hero-kicker` | Homepage hero |
| `.botany` lower-corner specimens | Hero corner illustrations |
| `.bloom` beside the editorial column (`.about`) | `FieldNotes` specimen |
| `.rule` painted divider, `.section-label` tracked caps | Section rhythm utilities |
| `.plate-list` index rows — number / serif title / tracked meta | Plate captions and the principles index |
| `.foot` colophon line | Footer bottom line |
| `.sb-cast` ambient + contact shadow pools | `InkPlate` shadow, button elevation |
| `cue-breathe` keyframes | Hero scroll cue |

### What was rebuilt for ROOTS

- **Branding and navigation kept** — ROOTS wordmark, and Explore / Search / Libraries /
  Contribute / Sign In, unchanged in position and behaviour.
- **Content rewritten** for a heritage platform: specimen plates of folk song, weaving
  and harvest ritual; field notes on community stewardship; a contribute invitation.
- **New unit of display** — `InkPlate`, an ink-framed specimen page with a plate mark
  and editorial caption, used for the collection.
- **Botanical green added** alongside the reference's earth brown, per the brief.
- **Contrast corrected.** The reference's faint ink (`rgba(43,39,33,.36)` = 2.06:1)
  fails WCAG and was replaced with accessible tokens; see Accessibility below.

### Assets

Self-hosted in `public/`, integrity-verified against the registry's SHA-256 values:

| Asset | Source | Checksum |
| --- | --- | --- |
| `public/fonts/instrument-serif.woff2` | reference | ✅ match |
| `public/fonts/instrument-serif-italic.woff2` | reference | ✅ match |
| `public/fonts/newsreader.woff2` | reference | ✅ match |
| `public/sketchbook/bg-wash.jpg` | reference | ✅ match |
| `public/sketchbook/botany-left.png` | reference | ✅ match |
| `public/sketchbook/botany-right.png` | reference | ✅ match |
| `public/sketchbook/bloom.png` | reference | ✅ match (bottom rule trimmed) |
| `public/sketchbook/divider.png` | reference | ✅ match |

Three section plates — `section-map.png`, `section-preserve.png`, `section-stories.png` —
were newly drawn in the reference's ink-and-wash style for the homepage pillars, then
cropped and downscaled. The reference's nine Singapore landscape plates were **not**
carried over, as they are unrelated subject matter.

## Stack

| Concern     | Choice                                            |
| ----------- | ------------------------------------------------- |
| Framework   | React 18 + TypeScript (strict)                    |
| Build tool  | Vite 6                                            |
| Routing     | react-router-dom 6 (`createBrowserRouter`)        |
| Styling     | Plain CSS with design tokens (no UI framework)    |
| Mapping     | Leaflet 1.9.4 (2D, no tile server)                |
| Geo data    | Bundled Natural Earth GeoJSON in `public/geo/`     |

## Getting started

```bash
npm install
npm run dev       # http://localhost:5173
npm run server    # contributions API on http://127.0.0.1:8787 (see "Contributing a story")
npm run build     # type-check + production bundle in dist/
npm run preview   # serve the production build
npm run typecheck # types only
```

## Project structure

```
src/
├── App.tsx                  # Router definition — the only place routes are declared
├── main.tsx                 # Entry point, mounts React into #root
├── components/
│   ├── layout/              # Shell chrome
│   │   ├── Layout.tsx       # Wash + skip link + Navbar + page transition + Footer
│   │   ├── Navbar.tsx       # Sticky paper scrim, responsive collapse
│   │   └── Footer.tsx       # Wordmark, link groups, colophon line
│   ├── auth/                # Authentication experience
│   │   ├── DeskLamp.tsx     # Hanging lamp + conic-gradient light cone
│   │   └── AuthPage.tsx     # Sign In / Sign Up, shared card and lamp state
│   ├── ui/                  # Reusable, feature-agnostic primitives
│   │   ├── Button.tsx       # <Link> when `to` is set, else <button>
│   │   ├── Logo.tsx         # ROOTS wordmark + ink sprig
│   │   ├── Container.tsx    # Shared measure + gutter
│   │   └── PlaceholderPage.tsx
│   ├── map/                 # Atlas UI
│   │   ├── AtlasMap.tsx     # Leaflet map, layers, drill-down, overlays
│   │   ├── AtlasFilters.tsx # Six category chips
│   │   └── StoryPanel.tsx   # In-page info panel for a selected pin
│   ├── corroboration/       # Corroboration UI
│   │   ├── AccountPicker.tsx    # Choose accounts (records, versions, submissions, pasted)
│   │   └── AnalysisResults.tsx  # Classifications, similarities, disagreements, originals
│   ├── contribute/          # Contribution form UI
│   │   ├── ContributionForm.tsx  # The seven-section submission form
│   │   ├── FileField.tsx         # One optional attachment group (click or drag)
│   │   └── SubmissionPreview.tsx # Live "how this is preserved" panel
│   ├── explore/             # Explore + Search UI
│   │   ├── UnifiedSearch.tsx    # The seven-facet search bar
│   │   └── LocationDossier.tsx  # Folklore, counts, versions, contributors, related
│   ├── inventory/           # Cultural Inventory UI
│   │   ├── CategoryArt.tsx      # Hand-drawn SVG plate per category + botanical corners
│   │   ├── CategoryCard.tsx     # One shelf — a single link to /inventory/:category
│   │   ├── ContributionCard.tsx # One record as a catalogue card
│   │   └── InventoryFilters.tsx # Country → state → district → village cascade
│   └── home/
│       ├── Hero.tsx            # Headline, introduction, CTAs, scroll cue
│       ├── PurposeSections.tsx # Discover / Preserve / Understand spreads
│       ├── CulturalInventorySection.tsx # The six shelves, compact, on the homepage
│       ├── ConsensusNote.tsx   # The consensus-is-not-truth caveat
│       └── ContributeBand.tsx  # Closing invitation on the dark band
├── auth/                    # Auth domain logic (no React)
│   ├── authService.ts       # Backend boundary — honest about no API
│   └── validation.ts        # Pure field validators
├── map/                     # Atlas domain logic (no React)
│   ├── categories.ts        # The six categories: id, label, shape, pigment
│   ├── markerSvg.ts         # Inline SVG marker per category shape
│   └── labelPoints.ts       # Label anchors derived from the boundary data
├── corroboration/           # Corroboration domain logic (no React)
│   ├── types.ts             # The six classifications + analysis contract
│   ├── accounts.ts          # Account catalogue + keyword-overlap suggestions
│   └── corroborationService.ts # /api/corroboration client (honest failures)
├── contributions/           # Contribution domain logic (no React)
│   ├── validation.ts        # Vocabularies, file rules, pure validation
│   ├── contributionService.ts # POST multipart to /api/contributions, receipts
│   └── draft.ts             # On-device draft (text only, guarded storage)
├── inventory/               # Cultural Inventory domain logic (no React)
│   └── inventory.ts         # Shelf copy, cascading filter options, summaries
├── explore/                 # Explore + Search domain logic (no React)
│   ├── drill.ts             # Place hierarchy, path helpers, URL params
│   ├── searchIndex.ts       # Seven-facet index, ranking, facet options
│   ├── relations.ts         # Contributors, version, related-tradition lookups
│   └── store.ts             # Shared selection, synced across both pages
├── pages/                   # One component per route
├── data/
│   ├── navigation.ts        # Nav + footer link definitions
│   ├── home.ts              # Homepage sections + consensus note copy
│   └── atlas.ts             # Folklore records, contributors, versions, relations
├── styles/
│   ├── tokens.css           # Colour, type, spacing, motion — plus @font-face
│   └── global.css           # Reset, wash, utilities, page-entrance animation
└── types/navigation.ts

server/
├── contributions-server.mjs # Zero-dep submissions + corroboration API (npm run server)
├── corroboration.mjs        # AI prompt, JSON parsing, ROOT guardrails, analysis store
├── ai-client.mjs            # OpenAI-compatible client (env / server/.env)
└── .env.example             # AI_API_KEY / AI_BASE_URL / AI_MODEL template
public/
├── geo/                     # Natural Earth boundary data (see "The atlas")
│   ├── land-50m.geojson     # Coastline, one MultiPolygon
│   ├── countries-50m.geojson# 241 country polygons, `name` property
│   └── states-50m.geojson   # Admin-1 polygons for the 19 story countries
├── fonts/
└── sketchbook/              # Reference plates, textures, botanicals
```

## Conventions

- **Tokens over literals.** Colours, spacing and timing come from `tokens.css`.
- **One component, one stylesheet.** Sibling `.css` file, BEM-ish prefix.
- **Routes in one place.** Add a page in `App.tsx`, then its entry in `data/navigation.ts`.
- **Decorative art is `aria-hidden`.** Only plates carry meaningful `alt` text.

## Homepage

The homepage answers one question for a first-time visitor — what is this
place for? — in four moves:

1. **Hero** — *"Every Place Has a Story."* over the introduction, with
   `Explore the World` and `Contribute a Story`.
2. **Three pillars**, each a copy column beside a framed specimen plate,
   alternating recto/verso down the page:
   - **Discover the World** — explore cultural stories through an interactive
     geographical map.
   - **Preserve Our Heritage** — contribute folklore, festivals, traditions,
     arts, cuisine and oral histories.
   - **Understand Our Stories** — how multiple community accounts reveal
     recurring narratives while preserving different versions.
3. **A note on consensus** — *"Agreement is not the same as evidence."* A
   quiet two-column aside stating plainly that cultural consensus does not
   necessarily establish historical truth.
4. **Contribute band** — the closing invitation on the dark colophon band.

Section copy lives in `src/data/home.ts`, so the page's wording can be revised
without touching a component. The three section plates are new artwork in the
reference's ink-and-wash style (`public/sketchbook/section-*.png`).

## Authentication

`/sign-in` and `/sign-up` are two modes of one component, `AuthPage`.

### Lamp behaviour

The lamp is **not** toggled by hand — its state is derived, so the two
conditions compose correctly by construction:

```ts
const lampOn = hovering || focusWithin;
```

- Off on load.
- On when the pointer is over the card.
- On when focus is anywhere inside the card (any field, button or checkbox).
- Off only when **neither** holds — e.g. hovering while blurred keeps it lit,
  and blurring while hovered keeps it lit.

The cone is a `conic-gradient` radiating from the bulb with a 32° half-angle —
the spread of a real desk lamp — feathered across its boundary so the edges
read as light rather than as a shape. A radial mask fades it out down the card.
Because a `conic-gradient` cannot be blurred at the same time as being masked on
one element, the rays live on `::before` (blurred) and the falloff lives on the
element's `mask-image`.

Beam geometry is measured from the card with a `ResizeObserver`, so the cone
always spans the page it is lighting. On screens below 640px the throw is cut
short so the beam fades before the lower half of the form.

### No backend — and no pretending

There is **no authentication service connected to this project**: no API client,
no server, no endpoints, no mock users. `src/auth/authService.ts` is a real
client pointed at nothing.

- `VITE_AUTH_API_URL` is unset, so `signIn()` and `signUp()` resolve to
  `{ ok: false, code: 'NOT_CONFIGURED' }`.
- The card shows a standing notice saying so, and a submit reports the same
  thing. **Nothing is submitted, no account is created, no session is stored.**
- No cookies, no `localStorage`, no mock user list, no redirect to a
  "dashboard".
- Set `VITE_AUTH_API_URL` in `.env.local` and the identical forms begin
  working: `POST /sign-in` and `POST /sign-up` with JSON, expecting
  `{ user: { id, email, fullName? } }`. Error statuses map to stable codes
  (`401 → INVALID_CREDENTIALS`, `409 → EMAIL_IN_USE`, `429 → RATE_LIMITED`, …).

Client-side validation (`src/auth/validation.ts`) is a courtesy to the user, not
a security control — a real server must repeat every check it cares about.

### Fields

| Sign In | Sign Up |
| --- | --- |
| Email | Full name |
| Password | Email |
| Show / hide password | Password (+ strength meter) |
| Remember me | Confirm password |
| Forgot password link | Terms acceptance |

Both modes share the show/hide password toggle and the mode switch link.

## The atlas

`/explore` is an interactive 2D world atlas rendered from real Natural Earth boundary
data. It is **not** a static image: every coastline, border and region on screen is a
vector path drawn by Leaflet from bundled GeoJSON, and every pin is a record from
`src/data/atlas.ts`.

### Geometry

`public/geo/` carries pre-simplified GeoJSON (no tile server, no third-party requests,
no satellite imagery):

| File                   | Contents                                                   |
| ---------------------- | ---------------------------------------------------------- |
| `land-50m.geojson`     | Coastline as a single MultiPolygon — the paper fill        |
| `countries-50m.geojson`| 241 country polygons with a `name` property                |
| `states-50m.geojson`   | Admin-1 polygons for the 19 countries with story records, keyed `country` + `name` |

Rings are **unwrapped across the antimeridian** during preparation, so Russia, Fiji and
Antarctica draw as short paths rather than lines across the whole map. Polygon
coordinates therefore run slightly outside ±180° — that is intentional and is what
Leaflet expects.

`src/map/labelPoints.ts` holds a label anchor per country and per admin-1 unit, computed
offline with `polylabel()` (the point of maximum inscribed distance) so names sit inside
the body of a region rather than at a bounding-box centre.

### Drill-down

Five levels, reachable by clicking or by the breadcrumb:

```
world → country → state → district → village
```

- **Country and state** are matched against real boundary polygons. Click a country to
  zoom into it; its admin-1 units then appear. Click a state to zoom further.
- **District and village** are point records from `atlas.ts` — Natural Earth has no global
  admin-2 polygons, so districts are markers placed inside their verified state polygon.
- The breadcrumb at the bottom-left steps back up at any point.

### Detail revealed by zoom

| Zoom       | What appears                                        |
| ---------- | --------------------------------------------------- |
| ≥ 2.4      | Country labels                                      |
| ≥ 3.1      | State boundaries for the entered country            |
| ≥ 4.2      | State labels                                        |
| ≥ 5.2      | District markers                                    |
| ≥ 7.0      | Village names beside pins; labels above yield       |

Marker size also steps with zoom (17 → 30 px) so the world view stays readable on a phone.

### Pins and categories

Six categories, each with its own **shape** as well as its own muted pigment, so the map
does not depend on colour alone:

| Category        | Shape    | Pigment   |
| --------------- | -------- | --------- |
| Folklore        | circle   | `#4a6a52` |
| Festivals       | diamond  | `#b4562f` |
| Traditions      | triangle | `#8a6a2f` |
| Arts and Crafts | square   | `#7b5b8f` |
| Cuisine         | hexagon  | `#a05a52` |
| Oral Histories  | star     | `#3f6b7a` |

Pins are `L.divIcon` elements carrying inline SVG — no image requests. Hover shows the
village name and story title; click opens the in-page panel; the panel links through to
`/story/:id`, which can link back with `/explore?story=<id>` to re-open the same pin.

### Search

The atlas uses the shared seven-facet search bar described under **Explore and Search**
below. It replaced the earlier place-only `AtlasSearch`, which was deleted once the
unified bar landed.

### Panel positioning

`focusPoint()` in `AtlasMap.tsx` offsets the camera when a pin is selected so the info
panel never covers it: horizontally on wide screens (panel docked right), vertically on
narrow screens (panel docked to the bottom edge).

### Attribution

Boundaries are Natural Earth (public domain). The attribution line is rendered by
Leaflet's own control; the stock Leaflet flag is hidden because it clashes with the
sketchbook identity.

## Explore and Search

`/explore` and `/search` are two views of one selection. Both read and write the same
external store (`src/explore/store.ts`), so a place picked anywhere is the place shown
everywhere.

### What you can discover through

Seven facets, all in one index (`src/explore/searchIndex.ts`):

| Facet             | Example                    |
| ----------------- | -------------------------- |
| Country           | India, Peru, Japan         |
| State or province | Kerala, Yunnan, Osun       |
| District          | Thrissur, Birbhum, Cusco   |
| Village           | Raghurajpur, Karasjok      |
| Story title       | The Onam Sadya, Gion Matsuri |
| Contributor       | Marit Bongo, Helga Þórsdóttir |
| Cultural category | Cuisine, Oral Histories    |

Matching is **accent- and case-insensitive** (`Kyoto` finds `Kyōto`, `hue` finds `Huế`),
multi-word queries are ANDed, and results are grouped by facet, ranked exact → prefix →
word-prefix → substring. The bar is a real `combobox`: arrow keys walk the grouped list,
Enter opens the highlighted result, Escape closes.

### Selecting a location shows

`src/components/explore/LocationDossier.tsx` is the dossier for the selected place:

- **The folklore held there** — every record inside the path, with its category, language
  and village.
- **The number of contributions** — a three-column count: records, versions, named
  contributors.
- **Different versions of each story** — `versions[]` on every record. Each version
  carries a label, the place it is current, its own language and what distinguishes it.
- **Contributors, where attribution is permitted** — see the withholding rule below.
- **Related traditions** — the union of each record's `related[]`, minus anything already
  in the set. The relation is a hand-built cultural graph and is symmetric.

The dossier appears twice: in the atlas sidebar (compact) and beside the facet lists on
Search. On Search it carries a **“View this place on the atlas”** action.

### Attribution and withholding

Every record carries `attribution: 'permitted' | 'withheld'` and an array of contributor
ids. Eight records (Nigeria's Ifá verses and Osun-Osogbo festival, Peru's Qoyllur Rit'i,
Yunnan's torch festival, Bali's subak, Nathdwara's pichwai, Kerala's Onam sadya and the
Ainu yukar) are **withheld**: the people who shared them asked not to be named.

`namedContributors()` in `src/explore/relations.ts` returns an empty list for a withheld
record *before* it looks anything up, so there is nothing for a template to leak. The UI
renders a withheld notice instead. The withheld institutions are also absent from the
search index, so they cannot be found by name.

### Synchronising Search and the interactive globe

The atlas is a flat 2D Leaflet map, not a 3D globe — so “globe” here means the interactive
map view. Synchronisation runs both ways:

- pick a place or a story in **Search** → the atlas drills to it, opens the panel if a
  story was picked, and pulses the pin;
- click a country, state, district or pin **on the map** → Search's dossier shows the
  same selection.

The selection also lives in the URL: `/explore?country=India&state=Kerala` and
`/search?country=Peru` open with the place already selected, so a refresh or a shared link
keeps it. `pathToParams` / `paramsToPath` in `src/explore/drill.ts` do the conversion.

### Files

```
src/explore/
├── drill.ts         # world → country → state → district → village, and URL params
├── searchIndex.ts   # the seven-facet index, ranking and facet options
├── relations.ts     # contributors (with the withheld guard), versions, related graph
└── store.ts         # the shared selection (useSyncExternalStore, no dependency)
src/components/explore/
├── UnifiedSearch.*      # the seven-facet bar
└── LocationDossier.*    # folklore, counts, versions, contributors, related
```

## The Cultural Inventory

`/inventory` — and the homepage section of the same name — shelves the whole archive
by its six categories. It is a third door onto the same database the atlas pins and
Search indexes (`src/data/atlas.ts`): nothing is copied, every count, filter and card
is computed from those records at render time.

### The six shelves

| Shelf | Category | Shape | Pigment |
| ----- | -------- | ----- | ------- |
| I | Folklore | circle | botanical green `#4a6a52` |
| II | Festivals | diamond | rust `#b4562f` |
| III | Traditions | triangle | ochre `#8a6a2f` |
| IV | Arts and Crafts | square | plum `#7b5b8f` |
| V | Cuisine | hexagon | clay rose `#a05a52` |
| VI | Oral Histories | star | river blue `#3f6b7a` |

Each shelf is a `CategoryCard`: a hand-drawn inline-SVG plate
(`src/components/inventory/CategoryArt.tsx` — moon and story-tree, bunting and drum,
dancers, woven panel and vessel, steaming bowl, voice arcs over an open book) framed
by botanical corner sprigs, with editorial copy and live counts (contributions,
countries, places). The category's pigment and marker shape are shared with the atlas,
so a shelf and its pins are recognisably the same thing.

### Selecting a category

A card is one router link to `/inventory/:categoryId#inventory-browser` — there are
no decorative buttons. The browser below the shelves then shows that category's
contributions (`ContributionCard`s), narrowing by:

- **Country**, then **state or province**, **district** and **village** — a cascade
  (`src/components/inventory/InventoryFilters.tsx`) where each level only offers
  values that exist under the levels above it, with counts;
- category **tabs** (All contributions + the six shelves) to move between shelves.

Category and location live in the URL (`/inventory/cuisine?country=Japan`), so a
shelf view survives a refresh and can be shared from a story entry page, which links
back to its shelf. Withheld records keep the same guard as everywhere else:
contributor names never render, only the trust notice.

### Opening a contribution

Each `ContributionCard` opens the full entry (`/story/:id`) and also offers
*View on the atlas*, deep-linking `/explore?story=:id`. Cards show place, language,
telling count and permitted contributors.

### Files

```
src/inventory/
└── inventory.ts                 # Shelf copy, filter helpers, category summaries
src/components/inventory/
├── CategoryArt.tsx/.css         # The six drawn plates + botanical corners
├── CategoryCard.tsx/.css        # A shelf (full on /inventory, compact on Home)
├── ContributionCard.tsx/.css    # A record as a catalogue card
└── InventoryFilters.tsx/.css    # The country → village cascade
src/components/home/
└── CulturalInventorySection.tsx # The homepage section reusing CategoryCard
src/pages/
└── Inventory.tsx/.css           # /inventory and /inventory/:categoryId
```

## Contributing a story

`/contribute` is a seven-section submission form over the same archive every other
page reads: the story (title, category), where it belongs (country, state or
province, district, village or specific location), the account itself (description,
original language, translated version, source), provenance, credit, attachments and
a declaration.

### What is asked, and why

- **Contributor type** — Local, Traveller, Historian, Elder, or Other (with a
  free-text specify field shown only for Other).
- **How you know it** — one of *Personally witnessed*, *Passed down through
  generations*, *Heard from a local community*, or *Based on historical
  documentation*. This is stored as the contributor's own statement. It describes
  how they know the story; it is not a verdict by ROOTS, and the UI says so next
  to the choice.
- **Attribution** — *Name me* or *Keep my name private*, mirroring the archive's
  `permitted`/`withheld` rule. A withheld name is stored only inside the server
  record for reviewers; in the public API projection both the contributor name
  and the institution name are `null` (and the contact email is removed
  entirely), and the preview panel shows "Withheld — never published".
- **Attachments** — photographs, audio recordings and documents, all optional:
  up to five per group, 25 MB per file, 50 MB per submission (validated on the
  client and again on the server — the server also counts files per group and
  checks each file's extension and leading bytes against the heading it was
  attached under, so a renamed executable or a text file filed as a photograph
  is refused). Files are never kept in the on-device draft.

Validation (`src/contributions/validation.ts`, pure functions) runs on blur and on
submit, with an error summary whose links focus the offending field.

### Preserving the original submission

The form submits the contributor's wording verbatim — description and translation
are separate fields and are never rewritten into each other. A live
"How this is preserved" panel beside the form shows the account exactly as it
will be stored. While writing, a text-only draft is kept in the contributor's own
browser (labelled as a draft, never as a submission), and at any point they can
**download a copy** of the submission as JSON. On a successful send the draft is
cleared and the server receipt (reference, e.g. `ROOTS-2026-00001`) is shown.

### The backend

`server/contributions-server.mjs` is a zero-dependency Node service — there is
deliberately no new npm dependency anywhere in this project. The Vite dev and
preview servers proxy same-origin `/api` to it, so the form POSTs to
`/api/contributions` through the normal preview host:

```
POST /api/contributions   multipart/form-data (fields + photographs[]/audioRecordings[]/documents[])
GET  /api/health
GET  /api/contributions          metadata list (no file contents)
GET  /api/contributions/:id      one record's metadata
```

`VITE_CONTRIBUTIONS_API_URL` may instead point the client at a deployed API base
(the auth service's convention). If no service answers — e.g. a purely static
deploy — the form reports honestly that nothing was sent, keeps the draft, and
offers the downloadable copy. It never reports a success that did not happen;
the auth pages follow the same rule.

Every stored record carries `reviewStatus: 'pending_review'`,
`verificationStatus: 'unverified'` and `historicallyVerified: false`, assigned by
the server. **No submitted account is labelled historically verified** — promotion
out of pending review is a human, community-facing step that does not exist in
this build yet, so submissions are stored, not published into the atlas,
inventory or search index.

Storage (created on first use, git-ignored) lives in `server/data/`:
`submissions.json` plus attachment files under `server/data/files/<id>/`, with
sanitised filenames. A production deployment should put a hardened upload
service and authentication in front of this local server; the client contract
above is the part the form depends on.

## AI-assisted corroboration

`/corroborate` compares independently contributed accounts — archive records and
their versions, community submissions, or accounts pasted in for one comparison —
and asks a configured AI endpoint what they share, where they differ, and how
independent their sources are. Every original account is preserved verbatim below
the generated summary; a comparison never replaces, edits or publishes over them.

> **Cultural consensus is not historical proof.** Agreement between accounts
> attests a narrative as folklore. It never establishes that a mythical event,
> supernatural creature or historical incident factually happened — the system
> prompt, the server guardrails and the UI all say so.

### The six classifications

`Uncorroborated` · `Corroborated folklore` · `Cultural practice` ·
`Documented heritage` · `Contested narrative` · `Historical claim` — defined on
the page and returned with per-classification confidence (the model's
self-assessment of fit, explicitly not a probability of truth), a primary
classification, pairwise similarities, common narrative elements, a
differences/disagreements list, an independence assessment, counts (accounts,
independent groups, named contributors, places, languages) and a consolidated
summary attributing each element to its accounts.

### Real AI, or an honest refusal

Analysis runs server-side (`POST /api/corroboration/analyze`) against any
OpenAI-compatible chat-completions endpoint configured by `AI_API_KEY`,
`AI_MODEL` and optionally `AI_BASE_URL` (env or the git-ignored `server/.env`;
see `server/.env.example`). There are **no canned or simulated results**: with
no endpoint configured the API returns `503 AI_NOT_CONFIGURED`, the page shows
configuration guidance, and keyword-overlap candidate suggestions (a labelled,
non-AI retrieval step) remain available. AI errors and timeouts are reported
as themselves.

### Guardrails (applied server-side, shown in the result)

The model's JSON is validated against the allowed classifications and then
checked deterministically:

- **Independence gate** — "corroborated folklore" needs ≥2 sufficiently
  independent source lineages (grouped by ROOTS, not the model: same record,
  shared named contributor, or identical cited source). Otherwise it is
  downgraded to "uncorroborated", with the rule shown in the result.
- **Documentation gate** — "documented heritage" needs documentation cited
  *within the accounts*; otherwise it is downgraded to "historical claim".
- **Contest gate** — "contested narrative" needs at least one identified
  direct conflict.
- Verification status is never set by an analysis: every result is
  `unverified`, and withheld contributor names are never sent to the AI
  endpoint (submissions are re-read from the server store and redacted).

Analyses are stored in `server/data/analyses.json` with the model id, timestamp
and a hash of each account's text, and can be reopened from
`GET /api/corroboration`. Story entry pages deep-link here with their related
accounts preselected (`/corroborate?accounts=…`).

## The digital library (`/libraries`)

An immersive reading room adapted from the ThreeUI **BestsellersBookShowcase**
reference (canonically “Field Manuals — Tools for Thought”). The complete
source bundle was retrieved and inspected before any code was written —
`bestsellers-book-showcase.json` (schema 1) with its TSX frame wrapper, CSS,
and the canonical HTML document, which is where the design actually lives:
the `BestsellersBookShowcase` component is only a frame around that document.
The reference's structure, styling, motion and interactions are preserved and
re-pointed at cultural heritage:

- **The stage** — a dark earth-toned hall with film grain, the giant italic
  word drifting against the pointer, and books built in layered 3D (shadow,
  back board, striated page block, leaf fan, spine-shaded front cover) with
  the torn-paper “Read” sticker on hover/focus.
- **The detail view** — opening a collection settles its book to the left
  with the cover lifted and leaves fanned, the other books blur away, the
  word dissolves, blossoms fall, and the contents open beside it: keeping
  note, numbered contents, a featured telling, and the reference's dock
  (Atlas / Begin Reading / Full Entry / save-to-reading-list).
- **The menu** — the reference's full-screen italic menu, here listing the
  seven collections and the shelves.
- **The shelves** — every one of the 41 tellings bound as its own book and
  shelved in its collection, opening in the **in-page reader**: the book
  stands opened beside page-by-page reading (About → account → Versions →
  Keeping this record), with contributor attribution honouring withheld
  permissions, related-tradition chips, and actions to the full entry and to
  corroboration. `←`/`→` turn pages, `Escape` closes, focus returns to the
  book that was opened.

### The seven collections

Collections are editorial groupings over the same inventory the atlas reads
(`src/data/atlas.ts`, `src/library/collections.ts`); each telling is shelved
exactly once, and keeps its own category and attribution wherever it sits:
Folklore Archives (4), Traditional Stories (6), Historical Accounts (7),
Regional Festivals (6), Oral Histories (3), Traditional Arts and Crafts (8),
and Indigenous Knowledge (7 — knowledge systems held in their own tongues,
which is why a few records sit apart from their inventory category here).

### Covers, honestly made

The seven collection plates in `public/library-covers/` are new illustrations
generated for this build in the reference's antique-lithograph manner (cream
parchment, earth pigments, blank bands for the lettering) — the reference's
own cover art depicts AI coding tools and was not reused. Its looping cover
*videos* (the same plates with a glow travelling over them) are answered by a
slow CSS sheen on the new plates. Each story book's plate is drawn in code
(`CoverPlate` in `src/components/library/BookVisual.tsx`): an engraving in the
record's category pigment, seeded from its id so no two covers alike.

The reading list (the reference's save button) is real and local: saved books
persist in `localStorage` (`roots-reading-list-v1`), show a bookmark on their
cover, and are counted on the shelves. Adaptation notes: `prefers-reduced-motion`
stills the parallax, sheen and blossoms; overlays portal to the body with
z-indexes above the fixed navbar; every book is a real button with a label.

## Accessibility

- Every text colour meets **WCAG AA (≥4.5:1)** against its own background. Token values
  are contrast-checked and annotated in `tokens.css`. The reference's `--ink-faint`
  (2.06:1) is retained only as `--ink-rule` for non-text rules.
- Skip link, semantic landmarks, and heading order `h1 → h2 → h3`.
- Keyboard: visible focus rings, mobile panel closes on `Escape` and on route change.
- `prefers-reduced-motion: reduce` disables the page transition, scroll cue, bloom sway
  and scroll-behavior.
- Decorative specimens are `aria-hidden="true"`; plate artwork has descriptive alt text.
- **Auth form:** every input has a programmatic label; errors carry `role="alert"`
  and are wired to their field with `aria-describedby` + `aria-invalid`; the
  show/hide toggle is a real button with `aria-pressed` and `aria-controls`.
- **Mode-inactive fields** are removed from the tab order (`tabIndex={-1}` plus
  `aria-hidden`), so the Sign In tab sequence never lands on a Sign Up field.
- **The lamp is `aria-hidden`** with no focusable parts — it conveys state
  visually only, and the form is fully usable without it.
- Reduced motion still lights the lamp; only the fade is made instant.

## Responsive behaviour

Verified with no horizontal overflow at **1440 / 1024 / 768 / 390 px**. The nav collapses
to a toggle below 860px, plates reflow 3 → 2 → 1 column, and the hero buttons stack full
width below 640px.

## Routes

| Path          | Page                         | Status       |
| ------------- | ---------------------------- | ------------ |
| `/`           | Home                         | Implemented  |
| `/explore`    | The atlas                    | Implemented  |
| `/story/:id`  | A folklore entry             | Implemented  |
| `/search`     | Search and browse            | Implemented  |
| `/inventory`  | Cultural Inventory           | Implemented  |
| `/inventory/:categoryId` | One inventory shelf | Implemented  |
| `/libraries`  | The digital library          | Implemented  |
| `/contribute` | Contribute a story           | Implemented  |
| `/corroborate` | AI folklore corroboration   | Implemented  |
| `/sign-in`    | Sign in                      | Implemented  |
| `/sign-up`    | Sign up                      | Implemented  |
| `*`           | Not found                    | Implemented  |

## Intentionally out of scope (for now)

- Any backend or persistence — including an authentication service
- A 3D globe view (removed; the atlas is a flat 2D map by design)

## Roadmap hooks

- `InkPlate` is the unit of display: feed it any artwork and it arrives correctly framed
  and captioned, ready for the Explore grid.
- `Button` supports `primary | secondary | ghost | earth` and `md | lg`.
- The `.rule`, `.section-label` and `.page` utilities keep new sections on-system.
- `PlaceholderPage` is a stopgap — only the Not Found page still uses it.
- Add a contributor to `contributors` in `src/data/atlas.ts`, then reference its id from a
  record's `contributors[]`; set `attribution: 'withheld'` to keep a record anonymous and
  the UI will refuse to name it anywhere.
