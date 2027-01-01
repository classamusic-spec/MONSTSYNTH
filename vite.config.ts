/// <reference types="vitest/config" />
import { tabletCss } from './scripts/tabletCss.ts';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// MONSTER SYNTH — tablet-first PWA.
// `base: './'` keeps every asset path relative so the build also works from a sub-path
// (static hosting, a preview link, or an embedded demo).
// `VITE_DEMO=1` builds the embeddable single-file demo: no service worker, every
// asset inlined (see scripts/build-demo.mjs).
// iPadOS 15 is the last branch for the iPad mini 4. Also lower the
// renderer's static class blocks in the single-file build.
const tabletTarget = { target: 'safari15.4', cssTarget: 'safari15.4' };
const demo = process.env.VITE_DEMO === '1';

export default defineConfig({
  base: './',
  css: { postcss: { plugins: [tabletCss] } },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: demo ? { alias: { 'virtual:pwa-register': '/src/pwa-stub.ts' } } : undefined,
  plugins: [
    react(),
    !demo &&
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Monster Synth',
        short_name: 'Monster Synth',
        description: 'Make Noise. Make Monsters. Make Music.',
        start_url: './',
        scope: './',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        background_color: '#141646',
        theme_color: '#141646',
        categories: ['music', 'kids', 'education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest,txt}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // injectRegister is false, so registerType alone leaves updates
        // waiting for every existing phone tab to close.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  build: demo
    ? { ...tabletTarget, outDir: 'dist-demo', rolldownOptions: { output: { codeSplitting: false } }, assetsInlineLimit: 10_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 2600 }
    : { ...tabletTarget, sourcemap: false, chunkSizeWarningLimit: 900 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
