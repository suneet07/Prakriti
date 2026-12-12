// vite.config.js
// -----------------------------------------------------------------------------
// Vite config for the Prakritik React client (the "R" in our MERN stack).
// - plugin-react gives us JSX + Fast Refresh in dev.
// - base: '/' (absolute) because the store has nested routes such as
//   /product/:slug and /journal/:slug; relative paths would break there.
//   The host must send index.html for unknown paths (SPA fallback).
// - The dev proxy forwards /api calls to the Express server (port 5000) once
//   the backend exists, so the frontend never hard-codes the API host.
// -----------------------------------------------------------------------------
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/', // absolute: the app has nested routes (/product/..., /journal/...)
  server: {
    port: 5173,
    proxy: {
      // Every request to /api/* goes to the Node/Express backend in dev.
      '/api': 'http://localhost:5000',
      // Media uploaded from the admin panel is saved by the API.
      '/uploads': 'http://localhost:5000',
      // Dynamic SEO files served by the API.
      '/robots.txt': 'http://localhost:5000',
      '/sitemap.xml': 'http://localhost:5000',
    },
  },
});
