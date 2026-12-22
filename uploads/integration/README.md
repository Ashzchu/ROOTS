# ROOTS integration layer — reconstructed

This folder was missing from the uploaded bundle. It has been rebuilt:

- `roots-api.mjs` — the browser API client imported by `../site.js`
  (`createRootsClient()`), implemented from the call-sites in
  `site.js` / `app.js` / `workspace.js` against `../backend/main.py`.
- `world-map.mjs` — the explore-page map (`createWorldMap(places, onSelect)`),
  rebuilt as a dependency-free canvas renderer (the original MapLibre
  implementation and library were not in the bundle).

`roots.openapi.json` (referenced by the bundle README) is not regenerated
as a static file; the live OpenAPI document is served by FastAPI at
`/openapi.json` and the interactive docs at `/docs`.
