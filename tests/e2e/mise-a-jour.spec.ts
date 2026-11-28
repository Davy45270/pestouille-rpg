// Mise à jour sur le téléphone : une nouvelle version publiée s'affiche dès le PREMIER rechargement.
//
// Le build (`dist/`) est servi en v1 par un petit serveur statique du test, avec l'en-tête CSP de production. Après un
// premier chargement contrôlé par le service worker, le serveur passe en v2 : index.html porte une marque
// `<meta name="version-essai" content="v2">` et sw.js une nouvelle révision d'index.html, comme un nouveau build.
// Un seul `reload()` : la v2 doit être affichée sans autre geste. Avant le correctif (registerSW.js injecté,
// registerType 'autoUpdate'), le premier rechargement restait sur la v1 servie par l'ancien précache.
import { createServer, type Server } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, test } from '@playwright/test';
import { CSP } from '../../csp.ts';

const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'
};

function servir(racine: string): Promise<{ serveur: Server; url: string }> {
    const serveur = createServer((req, res) => {
        const chemin = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
        const fichier = normalize(join(racine, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
        if (!fichier.startsWith(racine)) { res.writeHead(403).end(); return; }
        try {
            const corps = readFileSync(fichier);
            res.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP });
            res.end(corps);
        } catch {
            res.writeHead(404).end();
        }
    });
    return new Promise(resolve => serveur.listen(0, '127.0.0.1', () => {
        const adresse = serveur.address();
        resolve({ serveur, url: `http://127.0.0.1:${typeof adresse === 'object' && adresse ? adresse.port : 0}/` });
    }));
}

test('une nouvelle version s’affiche dès le premier rechargement', async ({ page }) => {
    const racine = mkdtempSync(join(tmpdir(), 'pestouille-maj-'));
    cpSync('dist', racine, { recursive: true });
    const { serveur, url } = await servir(racine);
    try {
        await page.goto(url);
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui', { timeout: 60_000 });
        await page.evaluate(async () => {
            await navigator.serviceWorker.ready;
            if (!navigator.serviceWorker.controller) await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
        });
        await expect(page.locator('meta[name="version-essai"]')).toHaveCount(0);

        // v2 : nouvel index.html et nouvelle révision dans le précache, comme un nouveau build publié.
        const index = join(racine, 'index.html');
        writeFileSync(index, readFileSync(index, 'utf8').replace('<head>', '<head>\n  <meta name="version-essai" content="v2">'));
        const sw = join(racine, 'sw.js');
        const avant = readFileSync(sw, 'utf8');
        const apres = avant.replace(/(url:"index\.html",revision:")[^"]+"/, '$1version-essai-v2"');
        expect(apres, 'sw.js doit précacher index.html avec une révision').not.toBe(avant);
        writeFileSync(sw, apres);

        await page.reload();
        await expect(page.locator('meta[name="version-essai"]')).toHaveAttribute('content', 'v2', { timeout: 30_000 });
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui', { timeout: 60_000 });
    } finally {
        serveur.close();
        rmSync(racine, { recursive: true, force: true });
    }
});
