import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const nodeProcess = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
const base = nodeProcess?.env?.VITE_BASE_PATH || '/';

export default defineConfig({
  base: '/sylvan/', // <-- Must match your GitHub repo name!
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'logo.svg',
        'offline.html',
      ],
      manifest: {
        name: 'Sylvan — Offline-First Focus & Forest',
        short_name: 'Sylvan',
        description:
          'Cozy offline-first Pomodoro timer with hierarchical work categories, daily goals, reflections, and procedural tree growth.',
        theme_color: '#161614',
        background_color: '#161614',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: base,
        start_url: base,
        icons: [
          {
            src: 'logo.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'sylvan-pages',
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
    }),
  ],
});
