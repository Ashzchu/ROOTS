/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Base URL of the external ROOTS backend (see BACKEND_INTEGRATION.md).
   * Unset by default: the app then runs backend-free — read features serve
   * the bundled mock dataset in `src/mock/`, and write features (auth,
   * contributions, corroboration) report honestly that no service is
   * connected instead of faking success. Set this when a backend exists
   * and the same pages start talking to it — no component changes.
   */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
