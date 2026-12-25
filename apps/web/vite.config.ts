import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'assets/brand/nav-mark.png',
        'assets/brand/nav-mark-white.png',
        'assets/brand/nav-word-navy.png',
        'assets/brand/nav-word-white.png',
        'assets/brand/pens-compact.png',
        'assets/brand/espyro-logo-full-original-black.png',
        'assets/brand/espyro-logo.png',
      ],
      manifest: {
        name: 'ESPYRO Base',
        short_name: 'ESPYRO Base',
        description: 'Internal Engineering Hub & UAV Operations PWA',
        theme_color: '#eaf0f6',
        background_color: '#f5f7fa',
        display: 'standalone',
        icons: [
          {
            src: '/assets/brand/espyro-logo.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg}'],
        globIgnores: [
          '**/assets/{ar,fa,he,sk,uk,hr,is,ru,uz,tr,it,ko,fr,pl,pt,ja,de,vi,nl,zh,zh-hant,nb,es,emoji-data}-*.js',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
