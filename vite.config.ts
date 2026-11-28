import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { manifest } from './pwa-manifest.ts';
import { CSP, cspPlugin } from './csp.ts';

// Le runtime Webpack de la distribution Phaser a un repli pour les environnements sans globalThis.
function phaserGlobal(): Plugin {
    return {
        name: 'phaser-global-this',
        enforce: 'pre',
        config(_, { command }) {
            if (command === 'build') {
                const replacement = fileURLToPath(new URL('phaser-arcade-physics.min.js', import.meta.resolve('phaser')));
                return { resolve: { alias: [{ find: /^phaser$/, replacement }] } };
            }
        },
        transform(source, id) {
            if (!/\/phaser\/dist\/phaser(?:\.esm|-arcade-physics\.min)\.js$/.test(id)) return;
            const fallback = /this\s*\|\|\s*new Function\(['"]return this['"]\)\(\)/;
            return source.replace(fallback, 'globalThis');
        }
    };
}

// Les atlas d'origine restent disponibles pour la chaîne d'assets et ses empreintes.
function retirerSourcesDuVillage(): Plugin {
    return {
        name: 'sources-du-village',
        apply: 'build',
        async writeBundle({ dir }) {
            if (!dir) return;
            const dossier = join(dir, 'assets');
            const sources = (await readdir(dossier)).filter(file => /^v2-.*\.(?:json|webp)$/u.test(file));
            await Promise.all(sources.map(file => rm(join(dossier, file))));
        }
    };
}

export default defineConfig({
    base: './',
    // Deux pages : le jeu, et l'éditeur de cartes (pilote.html) dont « Jouer » relance le jeu sur la carte éditée.
    build: { chunkSizeWarningLimit: 2000, rolldownOptions: { input: { index: 'index.html', pilote: 'pilote.html' } } },
    // La prévisualisation sert dist/ avec l'en-tête CSP de production, en plus du <meta> injecté au build.
    preview: { headers: { 'Content-Security-Policy': CSP } },
    // Le service worker est enregistré par apps/web/mise-a-jour.ts : nouvelle version affichée au premier rechargement.
    plugins: [phaserGlobal(), cspPlugin(), retirerSourcesDuVillage(), VitePWA({
        strategies: 'generateSW', registerType: 'prompt', injectRegister: false, manifest,
        workbox: { cacheId: 'pestouille-rpg', clientsClaim: true, cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, globPatterns: ['**/*.{html,js,css,png,webp,woff2,json,webmanifest}'] }
    })]
});
