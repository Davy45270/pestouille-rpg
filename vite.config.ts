import { createHash } from 'node:crypto';
import { readdir, readFile, rm } from 'node:fs/promises';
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

// Empreinte des fichiers publics de assets/ (atlas, cartes) : `assetUrl` l'ajoute en `?v=`. Ces noms n'ont pas
// d'empreinte et la production les sert `immutable` : sans elle, un visiteur qui revient découpait d'anciennes images
// avec les rectangles du nouveau code (incident du 28/11, écran-titre en mosaïque).
function empreinteDesAssets(): Plugin {
    return {
        name: 'empreinte-des-assets',
        async config(config) {
            const racine = join(config.publicDir === false ? 'public' : config.publicDir ?? 'public', 'assets');
            const fichiers = (await readdir(racine, { recursive: true, withFileTypes: true })).filter(f => f.isFile())
                .map(f => join(f.parentPath, f.name)).sort();
            const h = createHash('sha256');
            for (const f of fichiers) h.update(f.slice(racine.length)).update(await readFile(f));
            return { define: { 'import.meta.env.EMPREINTE_ASSETS': JSON.stringify(h.digest('hex').slice(0, 8)) } };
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
    plugins: [phaserGlobal(), cspPlugin(), retirerSourcesDuVillage(), empreinteDesAssets(), VitePWA({
        strategies: 'generateSW', registerType: 'prompt', injectRegister: false, manifest,
        workbox: { cacheId: 'pestouille-rpg', clientsClaim: true, cleanupOutdatedCaches: true, maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, globPatterns: ['**/*.{html,js,css,png,webp,woff2,json,webmanifest}'],
            // Seules les sorties du bundler ont une empreinte dans leur nom ; les fichiers publics (atlas, cartes) prennent
            // une révision, sinon le précache garde à jamais leur première copie (défaut du plugin : tout `assets/`).
            dontCacheBustURLsMatching: /^assets\/.+\.(?:js|css|woff2)$/, ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
            // Révisions courtes (8 hex) pour assets/ seulement : le sw.js compte dans le budget des scripts. Les icônes et
            // le manifeste sont ajoutés une seconde fois par le plugin avec leur révision complète ; deux révisions
            // différentes pour une URL font refuser tout le précache par Workbox (T22 rouge, pipeline 160).
            manifestTransforms: [entrees => ({ manifest: entrees.map(e => e.url.startsWith('assets/')
                ? { ...e, revision: e.revision?.slice(0, 8) ?? null } : e), warnings: [] })] }
    })]
});
