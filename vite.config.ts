import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { manifest } from './pwa-manifest.ts';
import { CSP, cspPlugin } from './csp.ts';

export default defineConfig({
    base: './',
    build: { chunkSizeWarningLimit: 2000 },
    // La prévisualisation sert dist/ avec l'en-tête CSP de production, en plus du <meta> injecté au build.
    preview: { headers: { 'Content-Security-Policy': CSP } },
    plugins: [cspPlugin(), VitePWA({
        strategies: 'generateSW', registerType: 'autoUpdate', manifest,
        workbox: { cacheId: 'pestouille-rpg', clientsClaim: true, cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, globPatterns: ['**/*.{html,js,css,png,webp,json,webmanifest}'] }
    })]
});
