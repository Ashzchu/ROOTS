import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite dev/preview server.
// - host: true so the app is reachable from the Arena preview proxy.
// - allowedHosts: permits the proxied preview domain.
export default defineConfig({
  plugins: [react()],
  // Pre-bundle everything the app imports up front. Without this, Vite discovers
  // a new dependency mid-session, re-optimizes, and force-reloads the page —
  // which surfaces as an error in the preview tab while the server is fine.
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'react-router-dom', 'leaflet'],
  },
  // No API proxy: the frontend is backend-independent. API calls go to
  // VITE_API_BASE_URL (see src/config/apiConfig.ts); unset = mock-data /
  // not-configured mode. Nothing is forwarded to a local server.
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
});
