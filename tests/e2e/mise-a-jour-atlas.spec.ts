// Visiteur qui revient après une mise à jour des images : il doit recevoir les atlas de la NOUVELLE version.
//
// Incident du 28/11 (téléphone de David, 84f0d03) : écran-titre en mosaïque, 182 erreurs. Les rectangles des atlas sont
// embarqués dans le JS (empreinte dans le nom), mais les images `assets/<clé>.webp` n'en ont pas : le précache les
// inscrivait en `revision: null` (jamais retéléchargées) et la production les sert `immutable` pendant un an. Le
// nouveau code découpait donc d'anciennes images.
//
// v1 = le build du dépôt (dist/). v2 = un vrai second build dont chaque atlas .webp a changé d'octets (permutation
// circulaire des fichiers : chacun reste une image valide). Le serveur du test envoie les en-têtes de production :
// `immutable` sous assets/, `no-cache` ailleurs. Verdict : chaque .webp reçu par la page v2 a les octets de v2.
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { CSP } from '../../csp.ts';

const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'
};
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

function servir(racine: () => string): Promise<{ serveur: Server; url: string }> {
    const serveur = createServer((req, res) => {
        const chemin = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
        const base = racine();
        const fichier = normalize(join(base, chemin.endsWith('/') ? `${chemin}index.html` : chemin));
        if (!fichier.startsWith(base)) { res.writeHead(403).end(); return; }
        try {
            const corps = readFileSync(fichier);
            // En-têtes de pestouille.dav123.fr (relevés le 28/11) : immutable sous assets/, no-cache ailleurs.
            const cache = chemin.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
            res.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] ?? 'application/octet-stream', 'Cache-Control': cache, 'Content-Security-Policy': CSP });
            res.end(corps);
        } catch {
            res.writeHead(404).end();
        }
    });
    return new Promise(fin => serveur.listen(0, '127.0.0.1', () => {
        const adresse = serveur.address();
        fin({ serveur, url: `http://127.0.0.1:${typeof adresse === 'object' && adresse ? adresse.port : 0}/` });
    }));
}

test('après une mise à jour des images, le visiteur qui revient reçoit les atlas de la nouvelle version', async ({ page }) => {
    test.setTimeout(420_000);
    const tmp = mkdtempSync(join(tmpdir(), 'pestouille-atlas-'));
    const v1 = join(tmp, 'v1'), v2 = join(tmp, 'v2'), public2 = join(tmp, 'public');
    cpSync('dist', v1, { recursive: true });
    // v2 : mêmes sources, chaque atlas .webp remplacé par le suivant (octets différents, image toujours valide).
    cpSync('public', public2, { recursive: true });
    const atlas = readdirSync(join(public2, 'assets')).filter(f => f.endsWith('.webp')).sort();
    expect(atlas.length, 'atlas .webp dans public/assets').toBeGreaterThan(1);
    const contenus = atlas.map(f => readFileSync(join(public2, 'assets', f)));
    atlas.forEach((f, i) => { writeFileSync(join(public2, 'assets', f), contenus[(i + 1) % atlas.length]!); });
    const { build } = await import('vite');
    await build({ configFile: resolve('vite.config.ts'), publicDir: public2, logLevel: 'warn', build: { outDir: v2, emptyOutDir: true } });
    // Le code change aussi (dans l'incident : nouveaux rectangles embarqués) : index.html marqué v2 et sa révision
    // renouvelée dans sw.js, comme le ferait le build de ce nouveau code.
    const index2 = join(v2, 'index.html');
    writeFileSync(index2, readFileSync(index2, 'utf8').replace('<head>', '<head>\n  <meta name="version-essai" content="v2">'));
    const sw2 = join(v2, 'sw.js');
    const avant = readFileSync(sw2, 'utf8');
    const apres = avant.replace(/(url:"index\.html",revision:")[^"]+"/, '$1version-essai-v2"');
    expect(apres, 'sw.js doit précacher index.html avec une révision').not.toBe(avant);
    writeFileSync(sw2, apres);

    let racine = v1;
    const { serveur, url } = await servir(() => racine);
    try {
        await page.goto(url);
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui', { timeout: 60_000 });
        await page.evaluate(async () => {
            await navigator.serviceWorker.ready;
            if (!navigator.serviceWorker.controller) await new Promise<void>(fin => navigator.serviceWorker.addEventListener('controllerchange', () => fin(), { once: true }));
        });

        // Publication de v2, puis retour du visiteur.
        racine = v2;
        const recus = new Map<string, Promise<Buffer>>();
        page.on('framenavigated', f => { if (f === page.mainFrame()) recus.clear(); });
        page.on('response', r => {
            const nom = new URL(r.url()).pathname.split('/').pop() ?? '';
            if (nom.endsWith('.webp') && r.ok()) recus.set(nom, r.body());
        });
        await page.reload();
        await expect(page.locator('meta[name="version-essai"]')).toHaveAttribute('content', 'v2', { timeout: 60_000 });
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui', { timeout: 60_000 });
        await page.waitForLoadState('networkidle');

        expect(recus.size, 'atlas .webp affichés par la page v2').toBeGreaterThan(0);
        const perimes: string[] = [];
        for (const [nom, corps] of recus) {
            const attendu = sha(readFileSync(join(v2, 'assets', nom)));
            if (sha(await corps) !== attendu) perimes.push(nom);
        }
        expect(perimes, 'atlas servis dans leur version précédente').toEqual([]);
    } finally {
        serveur.close();
        rmSync(tmp, { recursive: true, force: true });
    }
});
