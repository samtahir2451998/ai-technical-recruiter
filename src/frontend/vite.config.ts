/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Static SPA only (Cloudflare Workers Static Assets). No SSR, no server code.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Only VITE_PUBLIC_* variables reach the browser bundle; never put secrets there.
  envPrefix: 'VITE_PUBLIC_',
  server: {
    // Same-origin API in development: the browser talks to Vite, Vite forwards /api to the local ASP.NET API.
    proxy: {
      '/api': { target: 'https://localhost:7160', changeOrigin: true, secure: false },
      // Live interview updates (SignalR, WebSocket with long-polling fallback).
      '/hubs': { target: 'https://localhost:7160', changeOrigin: true, secure: false, ws: true },
    },
  },
  preview: {
    proxy: { '/api': { target: 'https://localhost:7160', changeOrigin: true, secure: false } },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
