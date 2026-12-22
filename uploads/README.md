# ROOTS · A living atlas of human culture

ROOTS serves the browser interface, account sessions, review tools and REST API from one FastAPI application. The hosted configuration uses Turso. The Windows demo has its own SQLite database for testing when the cloud is unavailable.

## Try the local demo

In the project folder, run `.\start-demo.cmd` and open [ROOTS](http://127.0.0.1:8000/). The first setup needs Python 3.13, the Windows Python launcher and internet for packages. Open `.runtime\demo-logins.txt` locally for three randomly generated accounts. Keep that file private.

| Role | Where to go | What to try |
| --- | --- | --- |
| Contributor | [Workspace](http://127.0.0.1:8000/workspace#contribute) | Write an account, check for related stories, submit and track the decision. |
| Steward | [Review](http://127.0.0.1:8000/workspace#review) | Review another person's account, publish or request changes, handle correction requests and test source exclusions in Witness Lens. |
| Programmer | [Console](http://127.0.0.1:8000/programmer) | Check the database location and counts, create contributors or stewards, export a snapshot or use manual story entry. |

Use the account menu to log out between roles. Anyone can read the [archive](http://127.0.0.1:8000/archive) and [world map](http://127.0.0.1:8000/explore). Public registration creates a contributor. Even a programmer must send a contribution through review. Only the operator CLI can create a programmer.

The demo starts with 57 illustrative stories and 199 accounts across 10 settlements. The world map can move anywhere. Pins and submissions use the settlement directory in `backend/fixtures/atlas.json`. Rangdhara and its four villages are fictional. The other six locations use approximate coordinates. An empty pin indicates a gap in this archive.

The local database is `.runtime\demo.sqlite3`. **Save local copy** creates a separate timestamped snapshot in `.runtime\backups`. **Download SQL** works with both SQLite and Turso. Backups contain restricted content, private sources, email addresses and password hashes. Session rows are excluded. Keep exports encrypted and private. Restore a snapshot into a fresh, empty database and verify its records before switching connections. Demo records and users do not sync to Turso.

## Connect Turso and one Vercel project

1. Open the [Turso dashboard](https://app.turso.tech/) and confirm SQL reads and writes work on a dedicated database. If the service blocks reads, check its status and usage. A new token alone may not clear a database-level block. Replace any token previously shared in chat and revoke the old one.
2. Copy `.env.example` to `.env` only if the file is missing. Set `TURSO_DATABASE_URL` to your `libsql://…turso.io` address and `TURSO_AUTH_TOKEN` to the new database token. Leave `DATABASE_URL` unset because it overrides Turso. Keep the token on the server.
3. Choose `ROOTS_DEMO=1` for the fictional pilot, or `ROOTS_DEMO=0` for an empty collection with the location directory. Use `ROOTS_ENCODER=lexical` on Turso and Vercel. Set these consistently before initialization. When set to `auto`, Turso also uses lexical matching. MiniLM works in the separate local demo.
4. In PowerShell, initialize the empty database once. Create the first programmer with an unused address you control. Replace the sample email. Save the generated password from your terminal. No email is sent.

```powershell
.\start-roots.cmd init-cloud
.\start-roots.cmd programmer --email your-address@example.org
```

The initialization command refuses unrelated or populated uninitialized schemas and skips existing initialized ROOTS databases. It stages the seed separately. No startup seeding runs on Vercel. If a provision fails partway, inspect the database before retrying. Never clear an existing database to make a demo work.

5. Stop the demo with Ctrl+C before running `.\start-roots.cmd` on port 8000. [Health](http://127.0.0.1:8000/api/health) must return `"database": "turso"` and `"status": "ok"`. Sign in as programmer, create a steward and use that account to review contributions. If you use a real service domain, configure your local `ROOTS_ORIGINS` separately to include your local origin.
6. Import the project root in Vercel. Use its [FastAPI preset](https://vercel.com/docs/frameworks/backend/fastapi) with no custom build command or output directory. `pyproject.toml` selects `backend.main:app`, `.python-version` selects 3.13, and `requirements.txt` contains the cloud runtime dependencies. Add the **server-side** environment variables below to your deployment before building. Keep untrusted preview branches away from the production database.

| Variable | Production value |
| --- | --- |
| `TURSO_DATABASE_URL` | Your Turso database URL |
| `TURSO_AUTH_TOKEN` | Your rotated database token |
| `ROOTS_DEMO` | Same value used at initialization |
| `ROOTS_ENCODER` | `lexical` |
| `ROOTS_SECURE_COOKIE` | `1` on HTTPS. Vercel also turns this on automatically. |
| `ROOTS_ORIGINS` | Optional comma-separated custom HTTPS origins with no paths. Vercel system URLs are included automatically. |

After deployment, check `/api/health`, sign in at `/programmer` and confirm counts, then submit and review one authorized test account. Never publish the repository as a static folder. `.env`, `.runtime` and credentials do not belong in a handoff.

## Maps, search and offline reading

[MapLibre GL JS](https://maplibre.org/) loads the [OpenFreeMap Liberty style](https://openfreemap.org/quick_start/) with [OpenStreetMap attribution](https://www.openstreetmap.org/copyright). No tile API key is needed. The overview uses Natural Earth boundaries from world-atlas. Fonts and the map renderer are bundled. To rebuild those assets, use Node 24 and run the following in the project root.

```powershell
npm.cmd install --prefix .runtime/map-pack --ignore-scripts maplibre-gl@5.24.2 world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.2 @fontsource/inter@5.3.2 @fontsource/newsreader@5.3.1
node scripts/atlas.mjs
```

After service worker installation on localhost or HTTPS, the browser can reopen the site and recently requested public results when the connection fails. Up to 60 public API responses are reusable for 15 minutes. A withdrawn story may remain readable in a disconnected browser within that window. No credentials, account APIs, review pages with private data, private requests, SQL exports, submissions or map tile regions are cached by the worker. Browser writes need the server. Clear site data on shared devices. The separate demo can process writes locally while its own Python process is running.

The local demo uses [multilingual MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) when its checksum-verified model is available. `.\.venv\Scripts\python.exe -m backend.download_model` downloads the weights. Restart after downloading. Lexical mode uses character overlap for search and suggestions. It has no multilingual semantic guarantee. Both modes keep classification and comparison on the application server. Source counts and similarity scores cannot establish historical truth.

## Development and verification

Use [the browser client and API guide](integration/README.md), [interactive API docs](http://127.0.0.1:8000/docs) and [OpenAPI JSON](integration/roots.openapi.json). On other platforms use Python 3.13 in a virtual environment, install `backend/requirements.lock`, and run `python -m backend` with an explicit `DATABASE_URL` or the Turso settings. The optional Compose stack uses PostgreSQL with PostGIS and pgvector for local development.

```powershell
.\.venv\Scripts\python.exe -m pytest -p no:cacheprovider
.\.venv\Scripts\python.exe -m backend.export
node tests/smoke.mjs
.\.venv\Scripts\python.exe scripts\package.py
```

Tests use disposable databases, including a local libSQL driver standing in for the cloud transport. The Node smoke test expects the seeded local server. See [evaluation notes](evaluation/README.md) for model-specific checks.

## Pilot boundaries

All stewards can read restricted submissions. An edit withdraws the prior account and creates a new pending one. Withdrawals redact active content and embeddings, while version numbers remain. Independent source counts rely on declared aliases. Use a trusted pilot group. Before accepting sensitive real submissions, plan for region-specific access, email verification and recovery, backup retention, migration procedures and distributed rate limits. This build uses process-local throttling, exact scans and in-memory SQL snapshot generation. Large archives need different export and search infrastructure.
