import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Dev only: accept the hosted preview proxy hostnames.
  server: { allowedHosts: ['.vorflux.com'] },
});
