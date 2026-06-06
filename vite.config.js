import { defineConfig } from 'vite';

// base './' so the built site works from any path (GitHub Pages, subfolders, file open).
// server.host exposes the dev server on your LAN so you can test on a real phone.
export default defineConfig({
  base: './',
  server: { host: true, open: true, allowedHosts: true },
  preview: { host: true, allowedHosts: true },     // allow the cloudflared tunnel host (*.trycloudflare.com)
  build: { target: 'es2018' },
});
