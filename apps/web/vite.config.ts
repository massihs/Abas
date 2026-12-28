import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Set BASE_PATH=/abas to serve the app under a folder of an existing site. The API reads the same variable.
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

export default defineConfig({
  base,
  plugins: [react()],
  // The content policy allows files from this server only, so nothing may be inlined as a data: URL.
  build: { assetsInlineLimit: 0 },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4000' } },
});
