import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'StoryBoard DM',
        short_name: 'StoryBoard',
        description: 'Assistant du maître du jeu, hors ligne',
        theme_color: '#15161C',
        background_color: '#15161C',
        display: 'standalone',
        icons: [{ src: 'icones/icone.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
