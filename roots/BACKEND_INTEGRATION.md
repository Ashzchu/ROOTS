# ROOTS — backend repair, categorisation & integration handover

Status: **the missing backend has been reconstructed and both applications
are running and connected.** The React frontend's design is untouched (zero
CSS/component/visual changes — only its service layer and one data-loading
hook call in `App.tsx` changed).

## What was missing (discovered by inspection)

The uploaded bundle contained only the backend project's own web shell
(16 root files). Everything it referenced from subfolders was absent —
verified by import/reference audit and a workspace-wide search:

- `backend/` — the entire Python package (`main.py` entrypoint declared in
  `pyproject.toml`/`vercel.json`), `fixtures/atlas.json`, both Dockerfiles,
  `requirements.lock`
- `integration/roots-api.mjs` (imported by `site.js`), `integration/world-map.mjs`
  (dynamically imported by `app.js`), `integration/roots.openapi.json`
- `assets/` — mark/atlas/world SVGs, maplibre CSS, 5 font files
- `scripts/atlas.mjs`, `tests/smoke.mjs`, `.env.example`, `.python-version`,
  `start-demo.cmd`, `start-roots.cmd`

No file was found hiding elsewhere in the workspace, and no database file
existed. The original demo dataset (57 stories / 199 accounts per the bundle
README) is therefore **not** restorable verbatim and is not claimed to be.

## What was rebuilt (in `/home/user/uploads/`, the backend project)

| Folder | Rebuilt | Contents |
|---|---|---|
| `backend/` | ✅ | `main.py` (FastAPI app: auth, catalogue, review workflow, requests, Witness Lens, programmer console, categorisation triggers, static shell), `db.py` (SQLAlchemy models), `categorise.py` (automatic categorisation), `seed.py` (demo seeding + operator CLI), `security.py` (Argon2/PBKDF2 + session tokens), `seed_atlas.json` (generated from the frontend's bundled dataset), `Dockerfile`, `db.Dockerfile`, `requirements.lock`, `__init__.py` |
| `integration/` | ✅ | `roots-api.mjs` (browser client matching every call-site in the shell), `world-map.mjs` (dependency-free canvas map with the same `createWorldMap(places, onSelect)` interface), `README.md` |
| `assets/` | ✅ | `mark.svg`, `atlas.svg`, `world.svg` (generated from the frontend's existing `land-50m.geojson`), the 5 referenced Inter/Newsreader `.woff2` files (downloaded from Google Fonts), `maplibre-gl.css` compatibility stub |
| `scripts/` | ✅ | `atlas.mjs` — regenerates `backend/seed_atlas.json` from the frontend dataset via its esbuild |
| `tests/` | ✅ | `smoke.mjs` — health/places/categories/languages/items/me checks |
| root | ✅ | `.env.example`, `.python-version`, `start-demo.cmd`, `start-roots.cmd` |

No folders were removed: nothing was unused (every present file is
referenced by the shell), and no duplicate backend existed to deduplicate.
The original root files (`app.js`, `site.js`, `workspace.js`, HTML, CSS,
`sw.js`, configs) were not modified.

## Database

- **Status: reconstructed demo database, created fresh.** No database
  existed in the bundle. The backend uses SQLAlchemy/SQLite at
  `.runtime/demo.sqlite3` (the demo setup the bundle README describes),
  created on first start and seeded **only when the items table is empty**.
- Seed source: `backend/seed_atlas.json`, generated from the sibling React
  frontend's bundled records (`src/mock/atlas.ts`) — 41 stories → 41 items,
  37 places, 123 accounts (main telling + versions), story links from
  `related[]`. Item ids/category editorials are preserved; withheld
  contributors' names are not copied into the database. This demo seed is
  labelled as such (`/api/health` → `demo: true`); it is not the original
  archive.
- `DATABASE_URL` can point SQLAlchemy at Postgres/Turso-style URLs as in the
  original design (SQLite is the verified path; Postgres is untested here).
- Nothing destructive: no drops/resets; backfill never overwrites manual
  categories; backups exclude session rows.

## Automatic library categorisation (`backend/categorise.py`)

Lightweight, dependency-free, backend-side keyword/phrase scoring (title
hits weigh double). Taxonomy (existing frontend categories, refined into
the library's eleven): **folktales, mythology, legends, festivals,
traditions, cultural-practices, historical-narratives, folk-art,
music-and-dance, rituals, oral-histories** (+ `uncategorised`).

- **On submit:** if the contributor supplies a category it is kept
  (`manual`); otherwise the classifier assigns one automatically, or marks
  the record `uncategorised` + `requires_review` when confidence is low
  (needs ≥2 keyword hits and ≥40% share) — never a guessed category.
- **On publish (approve):** undetermined categories are re-predicted from
  the published accounts; confident predictions are assigned.
- **For existing records:** `POST /api/programmer/categorise/backfill`
  `{dryRun}` (steward/programmer) + an automatic startup pass. Manual
  categories are preserved, the pass is idempotent and non-destructive.
  Verified live: all 41 manual seed categories correctly skipped.
- **Geography:** records store the contributor-chosen directory place
  (`placeId`); no origins/locations are invented — unmatched places are
  refused at submission (React side) / 422 (API side).
- Single-account analysis (`POST /api/contributions/analyze`) returns the
  predicted category + confidence, review flags, and similar published
  stories by lexical similarity (`encoder: "lexical"` in `/api/health`;
  the original `minilm` encoder was part of the missing code).

## Endpoints (all implemented in `backend/main.py`, no longer guessed)

Public: `GET /api/health`, `/api/places`, `/api/categories`,
`/api/languages`, `/api/map.geojson`, `/api/items` (q, category, language,
country, state, district, placeId, trending, checkout, limit, offset),
`/api/items/{id}`, `/graph`, `/versions`, `POST /view`, account report.
Auth: `POST /api/auth/signup|login|logout` (+ `/api/signup|login|logout`
aliases), `GET /api/me` — cookie sessions, Argon2 passwords, roles
contributor/steward/programmer (public signup = contributor only).
Workspace/review: `POST /api/contributions`, `POST /api/contributions/analyze`,
`GET /api/contributions/mine|queue`, `GET|PATCH /api/contributions/{id}`,
`POST /withdraw`, `POST /decide`, `GET /api/requests[/mine]`,
`POST /api/requests/{id}/resolve`, `POST /api/items/{id}/lens|corroborate`.
Programmer: `GET /api/programmer/status`, `GET|POST /api/programmer/users`,
`POST /api/programmer/backup`, `GET /api/programmer/backup.sql`,
`POST /api/programmer/categorise/backfill`. Shell pages served at
`/`, `/archive`, `/explore`, `/workspace`, `/programmer` (+ `.html` forms),
`/docs` interactive API docs. Live OpenAPI at `/openapi.json` (supersedes
the missing static `roots.openapi.json`).

## Frontend connection

- Central client: `src/services/backendClient.ts` + `backendTypes.ts`
  (paths now real). Env: `VITE_API_BASE_URL` (`roots/.env.local` is set to
  `http://127.0.0.1:8000`). CORS verified from both `localhost:5173` and
  `127.0.0.1:5173` with credentials. No secrets in the frontend.
- Auth pages ↔ cookie session (sign-in/up, logout, restore via `/api/me`,
  401 clears local session cache).
- Contribute form ↔ `POST /api/contributions` with the documented field
  mapping (geography matched to directory `placeId`; language name→code;
  `accountBasis`→`sourceType`; translation appended verbatim under a
  marker; declaration→consent). Attachments still cannot be sent (backend
  input is JSON text) — refused honestly with the draft preserved.
- Library/Atlas/Search/Inventory/Story pages: `folkloreService` now swaps
  its synchronous facade to backend records when configured (via
  `useFolkloreVersion()` in `App.tsx`), mapping items→`StoryRecord`
  (category alias table, accounts→entry/versions, graph→related, place
  coordinates). Since the demo DB is seeded from the same records, the
  rendered content is unchanged. Unconfigured (no env var) = bundled mock,
  exactly as before. Collections in the Libraries page resolve through
  the swapped records (ids preserved).

## Verification performed (and limits)

Verified: Python compile; seeding (41/37/123); categoriser unit checks
(confident + honest-uncategorised cases); live API flows — smoke suite
7/7, signup→me→analyze (predicted *folktales*, conf 0.875)→submit
(auto-categorised)→steward queue→approve→published item+version→lens;
programmer status/users/backfill/backup; shell pages and every asset
HTTP 200; CORS preflight + credentialed GETs; frontend `tsc` + production
build clean; all React routes HTTP 200; zero CSS changed in this task.
**Not verified:** in-browser clicking through the React UI against the API
(no extensive browser testing, per instructions) — please verify manually.
Postgres/Turso URLs, Docker builds, and the shell's MapLibre-style explore
page in a real browser are likewise unverified.

## Running it

Backend (already running in this workspace; to run yourself):

```
cd /home/user/uploads
pip install -r backend/requirements.lock   # or: pip install -r requirements.txt
python -m backend.seed make-user --name "Demo Steward" --email steward@roots.demo --password "steward-demo-2026" --role steward
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Demo accounts in the reconstructed demo DB (change or remove for anything
real): steward `steward@roots.demo` / `steward-demo-2026`,
programmer `programmer@roots.demo` / `programmer-demo-2026`.

Frontend:

```
cd /home/user/roots
# .env.local already sets VITE_API_BASE_URL=http://127.0.0.1:8000
npm run dev        # http://localhost:5173
```

Configuration you may provide: `DATABASE_URL` (uploads `.env` /
environment), `ROOTS_ORIGINS`, `ROOTS_SECURE_COOKIE=1` for HTTPS,
`ROOTS_DEMO=0` for non-demo mode. Protected-route note: the React app has
no global auth guard (pages are public; creating/submitting needs the
session cookie, enforced by the backend).

## Remaining limitations

- Demo seed ≠ original archive (57 stories/199 accounts unrecoverable).
- `minilm` encoder not rebuilt (lexical similarity only); heavy ML deps in
  the original `requirements.txt` are retained for that profile but unused
  by the demo runtime (`requirements.lock` pins the core subset).
- File attachments on contributions, and the React Corroborate page's
  multi-account AI comparison, still have no backend support (honest
  failures, no fabrication).
- `world-map.mjs` is a dependency-free canvas map, not MapLibre; fonts are
  Google-Fonts variable files served under the CSS's expected filenames.
- Dockerfiles are reconstructed minimal versions (untested builds);
  Postgres service in compose is optional for the SQLite demo profile.
