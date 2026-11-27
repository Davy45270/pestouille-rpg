// Lot 2 de la v2 : le village (premier cercle) vient des planches de David, et l'on ne marche jamais sur un bâtiment.
// - A3 : bâtiments, décor de la place et PNJ découpés des planches v2 ; plus de fond agrandi ni de PNJ de la v1 ;
// - A2 : aucune image du village agrandie (≤ 1 px CSS par px d'atlas), sur les 6 formats de P18 ;
// - proportions : un bâtiment fait de 2,5 à 6 fois la hauteur de Pestouille ;
// - collisions (exigence de David du 24/11) : toute case dont le centre ou un quart tombe sur un pixel opaque d'un décor
//   plein est un mur, sauf ses portes ; tout mur intérieur est dessiné ; toucher ou glisser ne fait rien traverser ;
//   le tour de la place au doigt ne passe par aucun obstacle.
import { readFileSync } from 'node:fs';
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { ecran, ouvrir, spritesScene } from './ecrans-outils';
import { attendreArret, caseEcran, demarrer, toucher } from './outils';
import { HERBE_VILLAGE } from '../../packages/renderer-phaser/src/sol';
import { habitantsVillage, mobilierVillage, piedDecor } from '../../packages/renderer-phaser/src/village';

const FORMATS: readonly (readonly [number, number])[] = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]];
const BATIMENTS = ['auberge', 'temple-soigneur', 'forgeron', 'armurier', 'herboriste', 'puits', 'maison-paysan'];
const PNJ_V2_MIN = 10;
const PROPS_PLACE = ['fontaine', 'banc', 'lanterne', 'banniere-bleue', 'banniere-rouge', 'panneau-affichage', 'etal', 'caisses',
    'panneau-indicateur', 'pot-fleurs-rose', 'pot-fleurs-blanc'];

type Case = { x: number; y: number };
// Calque `sol` du village : 1 = herbe, 2 = allée pavée, 3 = sous un mur (contrat de l'éditeur et de Sturgeon).
const village = JSON.parse(readFileSync('content/tiled/village.json', 'utf8')) as { width: number; layers: { name: string; data: number[] }[] };
const SOL_VILLAGE = village.layers.find(l => l.name === 'sol')!.data;
const LARGEUR_VILLAGE = village.width;
const SOL_ALLEE = 2;

/**
 * Cases que le dessin des décors pleins occupe : centre ou l'un des quatre quarts de la case sur un pixel d'alpha ≥ 128
 * du cadre d'atlas affiché. Rend aussi les portes déclarées.
 */
async function casesDessinees(page: Page): Promise<{ occupees: string[]; portes: string[]; terrain: string[] }> {
    return page.evaluate(async () => {
        const t = window.__PESTOUILLE_RPG_TEST__!;
        const g = t.grilleEcran()!;
        const terrain = t.terrain()!;
        const occupees = new Set<string>(), portes = new Set<string>();
        const atlas = new Map<string, { image: HTMLImageElement; frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }>();
        for (const d of t.decorsPleins()) {
            for (const p of d.portes) portes.add(`${p.x},${p.y}`);
            if (!atlas.has(d.atlas)) {
                const base = new URL('assets/', location.href);
                const image = new Image();
                image.src = new URL(`${d.atlas}.webp`, base).href;
                const [, frames] = await Promise.all([image.decode(),
                    fetch(new URL(`${d.atlas}.json`, base)).then(r => r.json() as Promise<{ frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }>)]);
                atlas.set(d.atlas, { image, frames: frames.frames });
            }
            const a = atlas.get(d.atlas)!;
            const { x, y, w, h } = a.frames[d.cadre]!.frame;
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const ctx = c.getContext('2d', { willReadFrequently: true })!;
            ctx.drawImage(a.image, x, y, w, h, 0, 0, w, h);
            const alpha = ctx.getImageData(0, 0, w, h).data;
            const opaque = (cx: number, cy: number) => {
                const u = (cx - d.x) / d.width, v = (cy - d.y) / d.height;
                if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
                const px = Math.floor((d.miroir ? 1 - u : u) * w), py = Math.floor(v * h);
                return alpha[(py * w + px) * 4 + 3]! >= 128;
            };
            const x0 = Math.max(0, Math.floor((d.x - g.gauche) / g.largeurCase));
            const x1 = Math.min(terrain[0]!.length - 1, Math.floor((d.x + d.width - g.gauche) / g.largeurCase));
            const y0 = Math.max(0, Math.floor((d.y - g.haut) / g.hauteurCase));
            const y1 = Math.min(terrain.length - 1, Math.floor((d.y + d.height - g.haut) / g.hauteurCase));
            for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
                const points = [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]];
                if (points.some(([px, py]) => opaque(g.gauche + (cx + px!) * g.largeurCase, g.haut + (cy + py!) * g.hauteurCase))) {
                    occupees.add(`${cx},${cy}`);
                }
            }
        }
        return { occupees: [...occupees], portes: [...portes], terrain };
    });
}

for (const [largeur, hauteur] of FORMATS) {
    test(`[A2][A3] village en ${largeur}×${hauteur} : bâtiments, place et PNJ des planches, aucune image agrandie`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ecran('village'));
        const cles = await spritesScene(page);
        for (const b of BATIMENTS) expect(cles, `bâtiment « ${b} » des planches`).toContain(b);
        const props = PROPS_PLACE.filter(p => cles.includes(p));
        expect(props.length, `décor de la place tiré de sa planche (${props.join(', ')})`).toBeGreaterThanOrEqual(4);
        const pnj = new Set(cles.filter(c => /-bas-repos-[a-d]$/.test(c)).map(c => c.replace(/-bas-repos-[a-d]$/, '')));
        expect(pnj.size, `PNJ des planches v2 (${[...pnj].join(', ')})`).toBeGreaterThanOrEqual(PNJ_V2_MIN);
        expect(cles.filter(c => c === 'fond-village' || c.startsWith('pnj-')), 'fond agrandi et PNJ de la v1').toEqual([]);
        const echelles = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.echelles());
        expect(echelles.length, 'échelles des images v2 relevées').toBeGreaterThan(0);
        const agrandies = echelles.filter(e => e.echelle > 1.0001).map(e => `${e.cle} ×${e.echelle.toFixed(2)}`);
        expect(agrandies, 'images du village agrandies (px CSS par px d’atlas > 1)').toEqual([]);
        const boites = await page.evaluate(() => {
            const t = window.__PESTOUILLE_RPG_TEST__!;
            return { pestouille: t.boites()!.units.find(u => u.id === 'pestouille')!, decors: t.decorsPleins() };
        });
        expect(boites.pestouille.height, 'Pestouille ≥ 48 px en exploration').toBeGreaterThanOrEqual(48);
        const rapport = (await page.locator('#scene canvas').boundingBox())!.height / (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.boites()!.height));
        for (const b of boites.decors.filter(d => BATIMENTS.some(n => d.cadre === `sprite-${n}`) && d.cadre !== 'sprite-puits')) {
            const r = b.height / (boites.pestouille.height * rapport);
            expect(r, `${b.cadre} : hauteur rapportée à Pestouille`).toBeGreaterThanOrEqual(2.5);
            expect(r, `${b.cadre} : hauteur rapportée à Pestouille`).toBeLessThanOrEqual(6);
        }
    });
}

test('[P16] village en 1280×800 : repères des bâtiments (e03) et éléments v2 placés le 24/11 sont à l’écran', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, ecran('village'));
    const attendus = ['e03-objets/sprite-tonneau', 'e03-objets/sprite-chaudron', 'e03-objets/sprite-pot',
        'v2-place/sprite-banniere-rouge', 'v2-place/sprite-panneau-affichage', 'v2-place/sprite-pot-fleurs-blanc',
        'v2-place-sol/sprite-dalle-carree', 'v2-arbre-village/sprite-dalle-grise'];
    await expect.poll(() => page.evaluate(() => window.__cadresVisibles())).toEqual(expect.arrayContaining(attendus));
});

test('[collisions] chaque case dessinée sous un décor plein est un mur, sauf ses portes ; chaque mur intérieur est dessiné', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, ecran('village'));
    const { occupees, portes, terrain } = await casesDessinees(page);
    const mur = (k: string) => { const [x, y] = k.split(',').map(Number); return terrain[y!]![x!] === '#'; };
    expect(occupees.length, 'cases sous les décors pleins').toBeGreaterThan(20);
    const traversables = occupees.filter(k => !mur(k) && !portes.includes(k));
    expect(traversables, 'cases « sol » dont l’image contient une façade, un toit ou un décor plein').toEqual([]);
    const W = terrain[0]!.length, H = terrain.length;
    // C0 étendue : le pied d'un mobilier qui dépasse du sol est dessiné (le mobilier en couvre au moins le quart), même
    // là où l'alpha échantillonné est mince ; une poche coupée du départ est murée sans être dessinée : aucun de ses murs ne borde une case libre.
    const pieds = new Set(mobilierVillage().flatMap(d => {
        const frames = (JSON.parse(readFileSync(`public/assets/${d.atlas}.json`, 'utf8')) as { frames: Record<string, { frame: { w: number; h: number } }> }).frames;
        return piedDecor(d, frames[`sprite-${d.id}`]!.frame).map(c => `${c.x},${c.y}`);
    }));
    const invisibles: string[] = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const k = `${x},${y}`;
        // Un mur que le joueur peut heurter (voisin d'une case libre) doit se voir ; une poche murée n'en a aucun voisin libre.
        const heurtable = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrain[y + dy!]?.[x + dx!] === '.');
        if (terrain[y]![x] === '#' && !occupees.includes(k) && !pieds.has(k) && heurtable) invisibles.push(k);
    }
    expect(invisibles, 'murs intérieurs sans dessin (mur invisible)').toEqual([]);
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

/**
 * Sol du village relevé sur la capture, hors des décors pleins et des personnages : énergie de gradient moyenne (|Δ| de
 * luminance entre pixels voisins) des cases libres (« . ») ; cases, libres ou murs, couvertes à moitié de « brique orange ».
 */
async function solCapture(page: Page): Promise<{ energies: number[]; orange: string[]; vert: Record<string, number> }> {
    const png = (await page.screenshot()).toString('base64');
    return page.evaluate(async png => {
        const t = window.__PESTOUILLE_RPG_TEST__!;
        const g = t.grilleEcran()!, terrain = t.terrain()!;
        const r = t.boites()!, dom = document.querySelector('#scene canvas')!.getBoundingClientRect();
        const couverts = [...t.decorsPleins(), ...r.units.map(u => ({
            x: dom.x + u.x * dom.width / r.width, y: dom.y + u.y * dom.height / r.height,
            width: u.width * dom.width / r.width, height: u.height * dom.height / r.height
        }))];
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const c = document.createElement('canvas');
        c.width = image.width; c.height = image.height;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(image, 0, 0);
        const k = image.width / innerWidth;
        const energies: number[] = [], orange: string[] = [], vert: Record<string, number> = {};
        for (let y = 0; y < terrain.length; y++) for (let x = 0; x < terrain[0]!.length; x++) {
            const bx = g.gauche + x * g.largeurCase, by = g.haut + y * g.hauteurCase;
            if (bx < dom.x || by < dom.y + 140 || bx + g.largeurCase > dom.right || by + g.hauteurCase > dom.bottom - 60) continue;
            if (couverts.some(b => bx < b.x + b.width && b.x < bx + g.largeurCase && by < b.y + b.height && b.y < by + g.hauteurCase)) continue;
            const w = Math.floor(g.largeurCase * k), h = Math.floor(g.hauteurCase * k);
            const d = ctx.getImageData(Math.round(bx * k), Math.round(by * k), w, h).data;
            const lum = (i: number) => .299 * d[i]! + .587 * d[i + 1]! + .114 * d[i + 2]!;
            let somme = 0, n = 0, briques = 0, herbe = 0;
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
                const p = (j * w + i) * 4;
                if (d[p]! > 190 && d[p + 1]! < 130 && d[p + 2]! < 90) briques++;
                if (d[p + 1]! >= d[p]! && d[p + 1]! > d[p + 2]! + 25) herbe++;
                if (i + 1 < w) { somme += Math.abs(lum(p + 4) - lum(p)); n++; }
                if (j + 1 < h) { somme += Math.abs(lum(p + 4 * w) - lum(p)); n++; }
            }
            if (terrain[y]![x] === '.') energies.push(somme / n);
            if (briques > w * h / 2) orange.push(`${x},${y}`);
            vert[`${x},${y}`] = herbe / (w * h);
        }
        return { energies, orange, vert };
    }, png);
}

async function verifierSolVillage(page: Page): Promise<void> {
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.solVillage() ?? null)).not.toBeNull();
    const { sol, paveExiste } = await page.evaluate(() => {
        const t = window.__PESTOUILLE_RPG_TEST__!;
        return { sol: t.solVillage()!, paveExiste: t.textureExiste('village-pave') };
    });
    expect(sol.herbe).toEqual(['village-herbe']);
    const couleur = sol.couleurHerbe ?? -1;
    expect(couleur).toBeGreaterThanOrEqual(0);
    for (const [canal, decalage] of [16, 8, 0].entries()) {
        const valeur = (couleur >> decalage) & 0xff;
        expect(valeur).toBeGreaterThanOrEqual(HERBE_VILLAGE.ombre[canal]!);
        expect(valeur).toBeLessThanOrEqual(HERBE_VILLAGE.lumiere[canal]!);
    }
    expect([...new Set(sol.allees)]).toEqual(['v2-place-sol/sprite-dalle-carree']);
    expect(paveExiste).toBe(false);
}

test('[sol] herbe grainée aux couleurs de la planche, allées en dalles découpées', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, ecran('village'));
    await verifierSolVillage(page);
});

test('[sol] herbe grainée aux couleurs de la planche, allées en dalles découpées dans le village édité', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/pilote.html');
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    await page.locator('#jouer-carte').click();
    await page.waitForURL(/[?&]carte=/u);
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte()?.pret ?? false), { timeout: 30_000 }).toBe(true);
    expect((await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.carte()))?.base).toBe('village_lucioles_overworld');
    await verifierSolVillage(page);
});

for (const [largeur, hauteur] of [[1280, 800], [390, 844], [412, 488]] as const) {
    test(`[A3 sol] village en ${largeur}×${hauteur} : herbe douce, place pavée de la planche, aucune bande de briques`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ecran('village'));
        const cles = await spritesScene(page);
        expect(cles, 'dallage rond de la planche sous la place').toContain('dalle-ronde');
        const { energies, orange } = await solCapture(page);
        expect(energies.length, 'cases de sol libres relevées').toBeGreaterThan(8);
        const triees = [...energies].sort((a, b) => a - b);
        const mediane = triees[Math.floor(triees.length / 2)]!;
        test.info().annotations.push({ type: 'energie-sol', description: String(mediane) });
        // Herbe de tuiles v1 à 199caf7+lot 2 passe 1 : 25 ; sol peint de la forêt : 6 à 8.
        expect(mediane, 'énergie de gradient médiane du sol (herbe sans damier criard)').toBeLessThanOrEqual(12);
        expect(orange, 'cases de sol couvertes de briques orange').toEqual([]);
    });

    test(`[A3 allées] village en ${largeur}×${hauteur} : les allées pavées sont continues, sans herbe entre les pavés`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ecran('village'));
        const { vert } = await solCapture(page);
        const allees = Object.entries(vert).filter(([k]) => {
            const [x, y] = k.split(',').map(Number) as [number, number];
            return SOL_VILLAGE[y * LARGEUR_VILLAGE + x] === SOL_ALLEE;
        });
        // En 412×488, le groupe et le HUD couvrent l'allée : 2 cases dégagées seulement.
        expect(allees.length, 'cases d’allée visibles et dégagées').toBeGreaterThanOrEqual(largeur * hauteur > 300_000 ? 6 : 2);
        // Passe 2 : pavés isolés en losange, l'herbe paraît entre eux.
        const trouees = allees.filter(([, f]) => f > .15).map(([k, f]) => `${k} ${(f * 100).toFixed(0)} %`);
        expect(trouees, 'cases d’allée où l’herbe dépasse 15 % des pixels').toEqual([]);
    });
}

test('[A3 lisière] le village est bordé d’arbres des planches, qui sont des décors pleins', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, ecran('village'));
    const arbres = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.decorsPleins().filter(d => d.cadre === 'sprite-arbre').length);
    expect(arbres, 'arbres de la planche « arbre du village » en décor plein').toBeGreaterThanOrEqual(12);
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
        const pnj = new Set(habitantsVillage.map(h => cle(h.at.x, h.at.y)));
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
