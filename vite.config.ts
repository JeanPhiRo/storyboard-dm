import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Règle de sécurité (CSP) de la version publiée : seul le code livré avec l'application s'exécute, et rien ne part vers un autre site.
// `blob:` et `data:` : images des packs, musiques du MJ, petites images de la feuille de style.
const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self' blob: data:", "media-src blob:",
  "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ');

/** Absente en développement, où Vite injecte ses propres scripts et styles dans la page. */
const regleSecurite: Plugin = {
  name: 'regle-securite',
  apply: 'build',
  // En premier dans la page : la règle ne vaut que pour ce qui la suit.
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
};

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    regleSecurite,
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: mode === 'essai' ? 'StoryBoard DM (test)' : 'StoryBoard DM',
        short_name: mode === 'essai' ? 'StoryBoard test' : 'StoryBoard',
        description: 'Assistant du maître du jeu, hors ligne',
        theme_color: '#15161C',
        background_color: '#15161C',
        display: 'standalone',
        icons: [{ src: 'icones/icone.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      // test/ : version de test, avec son propre service hors ligne. Celui de l'application ne doit pas y répondre à sa place.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], navigateFallbackDenylist: [/\/test(\/|$)/] },
    }),
  ],
  test: { environment: 'node', include: ['tests/unitaires/**/*.test.ts'] },
}));
