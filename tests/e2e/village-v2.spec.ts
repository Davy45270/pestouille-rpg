import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';
import { attendreArret, caseEcran, demarrer, toucher } from './outils';
import village from '../../content/tiled/village.json' with { type: 'json' };

type Case = { x: number; y: number };
const reperes = village.layers.find(l => l.name === 'reperes')!.objects!;
const portes = reperes.filter(o => o.type === 'lieu' || o.type === 'sortie').map(o => `${o.x / 16},${o.y / 16}`);
const pnj = new Set(reperes.filter(o => o.type === 'pnj').map(o => `${o.x / 16},${o.y / 16}`));
const occupees = village.layers.find(l => l.name === 'objets')!.objects!.flatMap(o =>
    Array.from({ length: o.height / 16 }, (_, y) => Array.from({ length: o.width / 16 }, (_, x) =>
        `${x + o.x / 16},${y + o.y / 16}`)).flat());
async function casesDessinees(page: Page) {
    const terrain = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()!);
    return { terrain, portes, occupees };
}

test('le village entier montre les maisons, le mobilier et la lisière aux dimensions natives', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, ecran('village'));
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    const mesures = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage());
    const objets = mesures.filter(m => m.genre === 'objet');
    expect(objets.map(o => o.id)).toEqual(expect.arrayContaining([
        'auberge', 'temple-soigneur', 'forgeron', 'armurier', 'herboriste', 'puits', 'maison-paysan',
        'tonneau', 'chaudron', 'pot', 'banniere-rouge', 'panneau-affichage', 'pot-fleurs-blanc', 'dalle-carree', 'dalle-grise'
    ]));
    expect(objets.filter(o => o.id === 'arbre').length).toBeGreaterThanOrEqual(16);
    const habitants = new Set(reperes.filter(o => o.type === 'pnj' && !['eglantine', 'aubepin', 'brioche', 'sauge', 'mirabelle', 'lila', 'nox', 'borin'].includes(o.name)).map(o => o.name));
    expect(mesures.filter(m => m.genre === 'personnage' && habitants.has(m.id)).length).toBeGreaterThanOrEqual(10);
});

test.describe('au doigt, en 412×488 : on ne traverse jamais un obstacle', () => {
    test.skip(({ isMobile }) => !isMobile, 'gestes tactiles : projet tactile seulement');
    test.use({ viewport: { width: 412, height: 488 } });

    test('[collisions] toucher une case de bâtiment : repère « bloquée », aucun pas', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const { occupees, portes } = await casesDessinees(page);
        const visees: Case[] = [];
        for (const k of occupees.filter(k => !portes.includes(k))) {
            const [x, y] = k.split(',').map(Number) as [number, number];
            if (await caseEcran(page, x, y)) visees.push({ x, y });
        }
        expect(visees.length, 'cases de bâtiment visibles autour du départ').toBeGreaterThan(0);
        for (const c of visees.slice(0, 6)) {
            const avant = [await body.getAttribute('data-x'), await body.getAttribute('data-y')];
            const p = await caseEcran(page, c.x, c.y);
            if (!p) continue;
            await toucher(page, p);
            await expect(body, `case ${c.x},${c.y}`).toHaveAttribute('data-cible', 'bloquee');
            await page.waitForTimeout(300);
            expect([await body.getAttribute('data-x'), await body.getAttribute('data-y')], `case ${c.x},${c.y} : aucun pas`).toEqual(avant);
        }
    });

    test('[collisions] glisser contre un bâtiment : Pestouille s’arrête au bord', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const { occupees, portes, terrain } = await casesDessinees(page);
        const bloque = (x: number, y: number) => terrain[y]?.[x] === '#' || occupees.includes(`${x},${y}`) && !portes.includes(`${x},${y}`);
        const x0 = Number(await body.getAttribute('data-x')), y0 = Number(await body.getAttribute('data-y'));
        // Direction où l'obstacle dessiné le plus proche est en ligne droite depuis le départ.
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
        let meilleur: { d: readonly [number, number]; n: number } | undefined;
        for (const d of dirs) {
            let n = 1;
            while (!bloque(x0 + d[0] * n, y0 + d[1] * n) && n < 32) n++;
            if (occupees.includes(`${x0 + d[0] * n},${y0 + d[1] * n}`) && (!meilleur || n < meilleur.n)) meilleur = { d, n };
        }
        expect(meilleur, 'un bâtiment en ligne droite depuis le départ').toBeDefined();
        const { d, n } = meilleur!;
        const visitees: string[] = [];
        await page.exposeFunction('__noterCase', (k: string) => { visitees.push(k); });
        await page.evaluate(() => {
            new MutationObserver(() => {
                void (window as unknown as { __noterCase(k: string): Promise<void> }).__noterCase(`${document.body.dataset.x},${document.body.dataset.y}`);
            }).observe(document.body, { attributeFilter: ['data-x', 'data-y'] });
        });
        const scene = (await page.locator('#scene').boundingBox())!;
        const depart = { x: Math.round(scene.x + scene.width / 2), y: Math.round(scene.y + scene.height / 2) };
        const cdp: CDPSession = await page.context().newCDPSession(page);
        const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }]
        });
        await doigt('touchStart', depart.x, depart.y);
        for (let i = 1; i <= 6; i++) await doigt('touchMove', depart.x + d[0] * i * 10, depart.y + d[1] * i * 10);
        await page.waitForTimeout(Math.max(1500, n * 400));
        await doigt('touchEnd', depart.x + d[0] * 60, depart.y + d[1] * 60);
        await attendreArret(page);
        await expect(body, 'arrêt au bord de l’obstacle').toHaveAttribute('data-x', String(x0 + d[0] * (n - 1)));
        await expect(body).toHaveAttribute('data-y', String(y0 + d[1] * (n - 1)));
        const traversees = visitees.filter(k => { const [x, y] = k.split(',').map(Number); return bloque(x!, y!); });
        expect(traversees, 'cases d’obstacle traversées').toEqual([]);
    });

    test('[collisions] le tour de la place au doigt ne passe à travers aucun bâtiment', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const { occupees, portes, terrain } = await casesDessinees(page);
        const bloque = (x: number, y: number) => terrain[y]?.[x] === '#' || occupees.includes(`${x},${y}`) && !portes.includes(`${x},${y}`);
        const place = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.repere('village.place'));
        expect(place).not.toBeNull();
        const visitees: string[] = [];
        await page.exposeFunction('__noterCase', (k: string) => { visitees.push(k); });
        await page.evaluate(() => {
            new MutationObserver(() => {
                void (window as unknown as { __noterCase(k: string): Promise<void> }).__noterCase(`${document.body.dataset.x},${document.body.dataset.y}`);
            }).observe(document.body, { attributeFilter: ['data-x', 'data-y'] });
        });
        // Quatre jalons autour de la place (nord-est, sud-est, sud-ouest, nord-ouest), la case libre la plus proche de
        // chaque coin à 3 cases du centre ; le doigt touche chacun quand il est à l'écran.
        const jalons: Case[] = [];
        for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]] as const) {
            const cible = { x: place!.x + 3 * sx, y: place!.y + 3 * sy };
            let trouve: Case | undefined;
            for (let r = 0; r < 4 && !trouve; r++) {
                for (let dy = -r; dy <= r && !trouve; dy++) for (let dx = -r; dx <= r && !trouve; dx++) {
                    const c = { x: cible.x + dx, y: cible.y + dy };
                    if (!bloque(c.x, c.y) && terrain[c.y]?.[c.x] === '.') trouve = c;
                }
            }
            if (trouve) jalons.push(trouve);
        }
        expect(jalons.length, 'jalons libres autour de la place').toBe(4);
        let atteints = 0;
        // Comme un joueur : un jalon caché sous le HUD (ses gardes absorbent le toucher) ne se touche pas ; on touche
        // d'abord la case libre visible la plus proche de lui, la caméra le dégage, puis on le touche.
        const visible = (x: number, y: number) => page.evaluate(([x, y]) => {
            const p = window.__PESTOUILLE_RPG_TEST__!.caseEcran(x, y);
            return p && document.elementFromPoint(Math.round(p.x), Math.round(p.y))?.closest('#scene') ? p : null;
        }, [x, y] as const);
        for (const j of [...jalons, jalons[0]!]) {
            for (let essai = 0; essai < 3; essai++) {
                if (await body.getAttribute('data-x') === String(j.x) && await body.getAttribute('data-y') === String(j.y)) break;
                let p = await visible(j.x, j.y);
                if (!p) {
                    const proches = terrain.flatMap((ligne, y) => Array.from({ length: ligne.length }, (_, x) => ({ x, y })))
                        .filter(c => !bloque(c.x, c.y)).sort((a, b) => Math.hypot(a.x - j.x, a.y - j.y) - Math.hypot(b.x - j.x, b.y - j.y));
                    for (const c of proches.slice(0, 40)) if ((p = await visible(c.x, c.y))) break;
                }
                if (!p) break;
                await toucher(page, p);
                await attendreArret(page);
            }
            if (await body.getAttribute('data-x') === String(j.x) && await body.getAttribute('data-y') === String(j.y)) atteints++;
        }
        expect(atteints, 'jalons atteints au doigt').toBeGreaterThanOrEqual(4);
        const traversees = [...new Set(visitees)].filter(k => { const [x, y] = k.split(',').map(Number); return bloque(x!, y!); });
        expect(traversees, 'cases de bâtiment ou de décor plein traversées').toEqual([]);
    });
});

test.describe('au clavier (même chemin que la manette), en 412×488 : on ne traverse jamais un obstacle', () => {
    test.skip(({ isMobile }) => isMobile, 'flèches : projet clavier seulement');
    test.use({ viewport: { width: 412, height: 488 } });

    test('[collisions] foncer dans chaque direction depuis le départ : arrêt sur la case libre avant l’obstacle', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const terrain = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()))!;
        const libre = (x: number, y: number) => terrain[y]?.[x] === '.';
        const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as const;
        const lire = async () => ({ x: Number(await body.getAttribute('data-x')), y: Number(await body.getAttribute('data-y')) });
        const depart = await lire();
        let obstacles = 0;
        for (const [touche, [dx, dy]] of Object.entries(DIRS)) {
            await demarrer(page, info, '/?graine=slice');
            expect(await lire()).toEqual(depart);
            // Bord attendu : dernière case libre en ligne droite (au plus 6 pas, pour rester dans le premier cercle).
            let bord = { ...depart }, n = 0;
            while (n < 6 && libre(bord.x + dx, bord.y + dy)) { bord = { x: bord.x + dx, y: bord.y + dy }; n++; }
            const bute = !libre(bord.x + dx, bord.y + dy);
            if (bute) obstacles++;
            for (let i = 0; i < n + (bute ? 3 : 0); i++) {
                await page.keyboard.press(touche);
                await attendreArret(page);
                const ici = await lire();
                expect(libre(ici.x, ici.y), `${touche} : case ${ici.x},${ici.y} jamais un obstacle`).toBe(true);
            }
            expect(await lire(), `${touche} : arrêt au bord`).toEqual(bord);
        }
        expect(obstacles, 'au moins une direction bute sur un obstacle').toBeGreaterThan(0);
    });
});

test.describe('au doigt, en 412×488 : toute case libre du village est atteignable', () => {
    test.skip(({ isMobile }) => !isMobile, 'toucher : projet tactile seulement');
    test.use({ viewport: { width: 412, height: 488 } });

    // Arbitrage du 24/11 : une case libre que le doigt ne peut jamais atteindre (cachée sous une garde du HUD à chaque
    // approche) est un défaut du jeu (marge de caméra), pas du test. Comme un joueur : on touche la case visible non
    // atteinte la plus proche ; si aucune n'est visible, la case atteinte visible la plus proche d'une case manquante.
    // Une case est « visible » si un toucher en son centre (arrondi au pixel, comme le doigt) arrive à la scène.
    test('[collisions] balayage au doigt : chaque case libre reliée au départ est atteinte', async ({ page }, info) => {
        test.setTimeout(900_000);
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const { portes, terrain } = await casesDessinees(page);
        const cle = (x: number, y: number) => `${x},${y}`;
        // Les habitants se parlent au toucher et les portes se visitent : ni cibles, ni passages.
        const libre = (x: number, y: number) => terrain[y]?.[x] === '.' && !pnj.has(cle(x, y)) && !portes.includes(cle(x, y));
        const depart = { x: Number(await body.getAttribute('data-x')), y: Number(await body.getAttribute('data-y')) };
        const relies = new Set([cle(depart.x, depart.y)]), file = [depart];
        while (file.length) {
            const c = file.shift()!;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const n = { x: c.x + dx, y: c.y + dy };
                if (libre(n.x, n.y) && !relies.has(cle(n.x, n.y))) { relies.add(cle(n.x, n.y)); file.push(n); }
            }
        }
        expect(relies.size, 'cases libres reliées au départ').toBeGreaterThan(150);
        const atteintes = new Set([cle(depart.x, depart.y)]);
        await page.exposeFunction('__atteinte', (k: string) => { atteintes.add(k); });
        await page.evaluate(() => {
            new MutationObserver(() => {
                void (window as unknown as { __atteinte(k: string): Promise<void> }).__atteinte(`${document.body.dataset.x},${document.body.dataset.y}`);
            }).observe(document.body, { attributeFilter: ['data-x', 'data-y'] });
        });
        const visibles = (cases: string[]) => page.evaluate(cases => cases.flatMap(k => {
            const [x, y] = k.split(',').map(Number);
            const p = window.__PESTOUILLE_RPG_TEST__!.caseEcran(x!, y!);
            if (!p || !document.elementFromPoint(Math.round(p.x), Math.round(p.y))?.closest('#scene')) return [];
            return [{ k, x: p.x, y: p.y }];
        }), cases);
        let sansProgres = 0;
        for (let touche = 0; touche < 400 && sansProgres < 8; touche++) {
            const manquantes = [...relies].filter(k => !atteintes.has(k));
            if (!manquantes.length) break;
            const ici = { x: Number(await body.getAttribute('data-x')), y: Number(await body.getAttribute('data-y')) };
            const distance = (k: string, c: { x: number; y: number }) => { const [x, y] = k.split(',').map(Number); return Math.abs(x! - c.x) + Math.abs(y! - c.y); };
            let cibles = (await visibles(manquantes)).sort((a, b) => distance(a.k, ici) - distance(b.k, ici));
            if (!cibles.length) {
                // Se rapprocher : la case atteinte visible la plus proche d'une case manquante.
                const pres = (k: string) => Math.min(...manquantes.map(m => { const [x, y] = m.split(',').map(Number); return distance(k, { x: x!, y: y! }); }));
                cibles = (await visibles([...atteintes].filter(k => relies.has(k) && k !== cle(ici.x, ici.y)))).sort((a, b) => pres(a.k) - pres(b.k));
            }
            const avant = atteintes.size;
            const cible = cibles[0];
            if (!cible) break;
            await toucher(page, cible);
            await attendreArret(page);
            expect(await body.getAttribute('data-mode'), `toujours en exploration après le toucher de ${cible.k}`).toBe('exploration');
            sansProgres = atteintes.size > avant ? 0 : sansProgres + 1;
        }
        const jamais = [...relies].filter(k => !atteintes.has(k)).sort();
        expect(jamais, `cases libres jamais atteintes au doigt (${atteintes.size}/${relies.size} atteintes)`).toEqual([]);
    });
});
