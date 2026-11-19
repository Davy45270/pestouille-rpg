import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { manifest } from './pwa-manifest.ts';
import { CSP, cspPlugin } from './csp.ts';

// Le runtime Webpack de la distribution Phaser a un repli pour les environnements sans globalThis.
function phaserGlobal(): Plugin {
    return {
        name: 'phaser-global-this',
        enforce: 'pre',
        transform(source, id) {
            if (!id.endsWith('/phaser/dist/phaser.esm.js')) return;
            const fallback = /this \|\| new Function\('return this'\)\(\)/;
            return source.replace(fallback, 'globalThis');
        }
    };
}

export default defineConfig({
    base: './',
    build: { chunkSizeWarningLimit: 2000 },
    // La prévisualisation sert dist/ avec l'en-tête CSP de production, en plus du <meta> injecté au build.
    preview: { headers: { 'Content-Security-Policy': CSP } },
    plugins: [phaserGlobal(), cspPlugin(), VitePWA({
        strategies: 'generateSW', registerType: 'autoUpdate', manifest,
        workbox: { cacheId: 'pestouille-rpg', clientsClaim: true, cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, globPatterns: ['**/*.{html,js,css,png,webp,json,webmanifest}'] }
    })]
});
