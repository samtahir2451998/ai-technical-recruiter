/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Static SPA only (Cloudflare Workers Static Assets). No SSR, no server code.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Only VITE_PUBLIC_* variables reach the browser bundle; never put secrets there.
  envPrefix: 'VITE_PUBLIC_',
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
