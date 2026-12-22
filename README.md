# ROOTS — Contributory Cultural Archive

ROOTS is a bilingual-field cultural heritage application: a complete React
frontend (“sketchbook” editorial design, interactive 2D atlas, contributory
library) connected to a FastAPI backend that stores cultural records,
authenticates contributors/stewards/programmers, runs a review workflow,
and **automatically categorises** new cultural records into library
categories.

> Status: integration is complete and both servers run locally. The
> backend in `uploads/` is a reconstruction (see “A note on provenance”
> below) seeded with demo data derived from the frontend's bundled
> dataset — it is **not** the original production archive.

## Features

- **Contributory Library** — cultural records browsed/grouped by category,
  with search, filters, story detail pages and full metadata, all served
  from the backend database; new submissions appear after steward approval.
- **Automatic categorisation** — on submission the backend classifies the
  record (Folktales, Mythology, Legends, Festivals, Traditions, Cultural
  Practices, Historical Narratives, Folk Art, Music and Dance, Rituals,
  Oral Histories) from title + text keywords; uncertain records are marked
  `uncategorised` for human review instead of being guessed. Existing
  uncategorised records can be backfilled safely (manual categories are
  never overwritten).
- **Interactive Cultural Atlas** — 2D map (world → country → state →
  district → place) with location pins, category filters, unified search
  and story dossiers.
- **Contribution workflow** — signed-in contributors submit accounts;
  stewards approve/reject/request changes/restrict; approved accounts are
  published into stories with version history; correction/removal request
  tickets; Witness Lens (exclude source groups to see how support changes).
- **Accounts & roles** — cookie-session auth (Argon2 password hashing),
  roles `contributor` / `steward` / `programmer`; public sign-up creates
  contributors only.
- **Programmer console** — database status, user management, SQL backup
  export (sessions excluded), categorisation backfill.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript (strict) + Vite 6, React Router 6, Leaflet (2D atlas), custom CSS (no UI framework) |
| Backend | Python 3.13 + FastAPI, SQLAlchemy 2, Pydantic 2, uvicorn, Argon2 |
| Database | SQLite demo (`.runtime/demo.sqlite3`, seeded automatically) by default; `DATABASE_URL` supported for Postgres/Turso-style deployments |
| Tooling | Docker Compose (`uploads/compose.yaml`), esbuild (seed regeneration), Node smoke test |

## Repository structure

```
roots/                  React frontend (Vite app)
  src/
    pages/              Home, Explore, Search, Inventory, StoryEntry,
                        Libraries, Contribute, Corroborate, Auth
    components/         layout, map, library, contribute, corroboration, auth
    services/           API layer: backendClient (central client),
                        auth/contribution/user/folklore/atlas/library/
                        corroboration services, apiClient, apiConfig
    mock/               bundled fallback dataset (also the backend seed source)
    styles/, data/, explore/, inventory/, library/, map/, types/
  public/geo/           Natural Earth boundary GeoJSON (world/country/state)
  public/library-covers/, public/fonts/, public/sketchbook/
  BACKEND_INTEGRATION.md  Full integration + endpoint documentation

uploads/                FastAPI backend (project root for the API service)
  backend/              main.py (API + serves the shell UI), db.py (models),
                        categorise.py, seed.py, security.py, seed_atlas.json,
                        Dockerfile, db.Dockerfile, requirements.lock
  integration/          roots-api.mjs (browser client), world-map.mjs (map)
  assets/               SVGs, fonts, map CSS stub used by the shell UI
  app.js / site.js / workspace.js / sw.js
                        The backend's own static web shell (archive, explore,
                        workspace, programmer pages)
  scripts/atlas.mjs     Regenerates backend/seed_atlas.json from roots/src/mock
  tests/smoke.mjs       API smoke test
  compose.yaml, pyproject.toml, requirements.txt, vercel.json
```

## Prerequisites

- Node.js 18+ and npm (frontend)
- Python 3.13 (backend) — see `uploads/.python-version`

## Quickstart

### 1. Backend (terminal 1)

```bash
cd uploads
pip install -r backend/requirements.lock   # core runtime subset
# optional full original requirements (incl. ML extras): pip install -r requirements.txt

# create a steward and a programmer account (operator CLI; choose your own passwords)
python -m backend.seed make-user --name "Your Name" --email you@example.com --password "change-me-please" --role steward
python -m backend.seed make-user --name "Operator"  --email ops@example.com --password "change-me-too-please" --role programmer

python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

First start creates `.runtime/demo.sqlite3` and seeds it (41 stories /
37 places) from `backend/seed_atlas.json`. Verify with:

```bash
node tests/smoke.mjs http://127.0.0.1:8000
```

Interactive API docs: http://127.0.0.1:8000/docs

### 2. Frontend (terminal 2)

```bash
cd roots
cp .env.example .env.local    # then edit: see Configuration below
npm install
npm run dev                   # http://localhost:5173
```

Without `VITE_API_BASE_URL` the frontend runs standalone on its bundled
dataset and reports auth/contribution features as unavailable — set the
variable (below) to connect it to the backend.

## Configuration

Copy the examples and fill in locally — **never commit filled-in `.env`
files** (they are git-ignored).

`roots/.env.local` (frontend):

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL, e.g. `http://127.0.0.1:8000` |

`uploads/.env` (backend):

| Variable | Value |
|---|---|
| `DATABASE_URL` | Empty = demo SQLite; or a SQLAlchemy URL (Postgres/Turso) |
| `ROOTS_ORIGINS` | Comma-separated browser origins allowed with credentials (5173 dev origins included by default) |
| `ROOTS_SECURE_COOKIE` | `1` when served over HTTPS |
| `ROOTS_DEMO` | `1` demo dataset mode (default), `0` otherwise |

See the root `.env.example` for a combined quick reference. Authentication
uses the backend's session cookie — the frontend stores no tokens or secrets.

## Deployment

1. Push this repository to GitHub (see the commands in the handover notes
   that accompanied this tree; `git status` first to confirm no `.env`,
   database, `node_modules/` or `dist/` files are staged).
2. **Backend:** deploy `uploads/` as the service root —
   `uvicorn backend.main:app` (see `uploads/backend/Dockerfile`), or
   `docker compose up` from `uploads/` for the bundled Postgres profile.
   Set `DATABASE_URL`, `ROOTS_ORIGINS` (your frontend origin),
   `ROOTS_SECURE_COOKIE=1` (HTTPS), and create accounts with the
   `make-user` CLI. A `vercel.json` entrypoint (`backend.main:app`) is also
   included for serverless-style deploys.
3. **Frontend:** build the Vite app (`cd roots && npm run build`) and serve
   `dist/` statically (any static host), with
   `VITE_API_BASE_URL` set at build time to the deployed backend URL.
4. Point the frontend origin into the backend's `ROOTS_ORIGINS`, and create
   steward/programmer accounts on the deployed backend before use.

## Scripts

| Command | Where | Purpose |
|---|---|---|
| `npm run dev` / `npm run build` | `roots/` | Frontend dev server / production build |
| `npx tsc --noEmit` | `roots/` | Frontend typecheck |
| `python -m uvicorn backend.main:app --port 8000` | `uploads/` | Backend server |
| `python -m backend.seed make-user …` | `uploads/` | Create steward/programmer/contributor accounts |
| `node tests/smoke.mjs` | `uploads/` | Backend smoke checks |
| `node scripts/atlas.mjs` | `uploads/` | Regenerate seed data from the frontend dataset |

## A note on provenance

The backend under `uploads/` was reconstructed from the surviving shell
frontend and configs after the original Python package was found missing
from the source bundle; the demo database is seeded from the frontend's
bundled records and is labelled `demo` by `/api/health`. Details, endpoint
inventory and mapping tables: `roots/BACKEND_INTEGRATION.md`.

## Limitations

- Demo seed data (41 records) is not the original archive contents.
- Similarity analysis is lexical (keyword overlap); the `minilm` encoder
  from the original design is not rebuilt.
- Contribution file attachments and multi-account AI comparison are not
  supported by the backend API (the UI reports this honestly).
- Postgres/Turso profiles and Docker builds are provided but were verified
  only for the local SQLite demo profile.
