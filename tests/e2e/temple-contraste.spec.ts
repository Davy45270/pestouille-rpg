import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

// Verdict P12 du 26/11 (sha b6b7ae4) : à l'intérieur du temple, murs et sol se confondaient (damier gris uniforme) ; la
// grille respectait C0, l'œil non. Mesure : sur la capture, la luminance relative médiane du centre de chaque case
// visible, moyennée sur les murs puis sur le sol. Seuil 3:1, celui de WCAG 2.1 (critère 1.4.11, contraste des
// éléments graphiques nécessaires pour comprendre l'interface) : savoir où l'on peut marcher en est un.
// Au sha b6b7ae4 (dalles et blocs de pierre gris) : sous 3:1.
const SEUIL = 3;
// Palette (verdict P12 du 26/11, revue de #36) : un temple de PIERRE, pas une haie sur de l'herbe. La couleur moyenne
// des murs et du sol (pixel médian de chaque case) doit tomber dans la plage gris-bleu de fond-temple : teinte TSL entre
// 150° (briques du mur du fond, relevées à 162-176°) et 250° (blocs de pierre de la planche 02, 210-221°), saturation
// ≤ 0,35. Au sha 6f20205 (murs vert citron, sol vert moucheté) : teinte ≈ 80-110°, rouge.
const TEINTE = [150, 250] as const, SATURATION_MAX = 0.35;
function tsl([r, g, b]: readonly number[]): { teinte: number; saturation: number } {
    const [R, G, B] = [r! / 255, g! / 255, b! / 255];
    const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
    if (d === 0) return { teinte: 0, saturation: 0 };
    const saturation = d / (1 - Math.abs(2 * l - 1));
    const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    return { teinte: (h * 60 + 360) % 360, saturation };
}
const FORMATS = [[390, 844], [1280, 800]] as const;

const ECRANS = {
    temple: ecran('temple'),
    leviers: { id: 'leviers', chemin: '/?rejeu=leviers', attendre: 'body[data-node="temple.switches"] #scene canvas' },
    'ouverture-coffre': { id: 'ouverture-coffre', chemin: '/?rejeu=ouverture-coffre', attendre: 'body[data-node="temple.key"] #scene canvas' }
} as const;

for (const id of ['temple', 'leviers', 'ouverture-coffre'] as const) {
    for (const [largeur, hauteur] of FORMATS) {
        test(`[C0] ${id} ${largeur}×${hauteur} : murs et sol contrastés d'au moins ${SEUIL}:1, en pierre gris-bleu`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            // Mouvements réduits : relevé du 26/11, en 1280×800 dans la salle de la clé, la caméra oscille de 30 à 45 px
            // en continu sans cela (déjà sur main b6b7ae4, signalé à part) ; la mesure porte sur le rendu des cases.
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await ouvrir(page, ECRANS[id]);
            await expect(page.locator('body')).toHaveAttribute('data-cases-hors-sol', '0');
            // Marche finie (le rejeu du coffre fait marcher le groupe), sortie de la clé terminée (1,2 s), puis caméra posée.
            await expect(page.locator('body[data-marche]')).toHaveCount(0, { timeout: 30_000 });
            await page.waitForTimeout(1_500);
            // Caméra posée (le coffre s'ouvre et la caméra glisse) : la case du meneur ne bouge plus pendant 300 ms.
            const meneur = () => page.evaluate(() => JSON.stringify(window.__PESTOUILLE_RPG_TEST__?.caseEcran(Number(document.body.dataset.x), Number(document.body.dataset.y)) ?? null));
            await expect.poll(async () => {
                const avant = await meneur();
                await page.waitForTimeout(300);
                return avant !== 'null' && avant === await meneur();
            }, { timeout: 15_000 }).toBe(true);
            const lireCases = () => page.evaluate(() => {
                const t = window.__PESTOUILLE_RPG_TEST__!;
                const terrain = t.terrain() ?? [];
                const px = Number(document.body.dataset.x), py = Number(document.body.dataset.y);
                const out: { x: number; y: number; mur: boolean }[] = [];
                terrain.forEach((ligne, y) => {
                    for (let x = 0; x < ligne.length; x++) {
                        // Le groupe et ses voisins couvrent le sol de personnages : hors mesure.
                        if (Math.abs(y - py) <= 1 && Math.abs(x - px) <= 4) continue;
                        const p = t.caseEcran(x, y);
                        if (p) out.push({ x: p.x, y: p.y, mur: ligne[x] === '#' });
                    }
                });
                const a = t.caseEcran(px, py), b = t.caseEcran(px + 1, py) ?? t.caseEcran(px - 1, py);
                return { out, cote: a && b ? Math.abs(b.x - a.x) : 32 };
            });
            // La caméra peut encore glisser d'une fraction de case : les centres des cases sont relevés avant ET après la
            // capture, qui n'est gardée que s'ils n'ont pas bougé.
            let cases = await lireCases(), png = '';
            for (let essai = 0; essai < 10; essai++) {
                png = (await page.screenshot()).toString('base64');
                const apres = await lireCases();
                if (JSON.stringify(apres) === JSON.stringify(cases)) break;
                cases = apres;
                expect(essai, 'caméra immobile le temps d\'une capture').toBeLessThan(9);
            }
            const r = await page.evaluate(async ({ b64, cases: cs, cote }) => {
                const img = new Image();
                img.src = `data:image/png;base64,${b64}`;
                await img.decode();
                const cv = document.createElement('canvas');
                cv.width = img.naturalWidth; cv.height = img.naturalHeight;
                const ctx = cv.getContext('2d', { willReadFrequently: true })!;
                ctx.drawImage(img, 0, 0);
                const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
                const k = cv.width / innerWidth, demi = Math.max(1, Math.floor(cote * k / 4));
                const somme = { mur: 0, sol: 0 }, n = { mur: 0, sol: 0 };
                const rgb = { mur: [0, 0, 0], sol: [0, 0, 0] };
                for (const c of cs) {
                    // caseEcran vise les pieds d'un personnage (0,85 de la case) : le centre est 0,35 case plus haut.
                    const d = ctx.getImageData(Math.round(c.x * k) - demi, Math.round((c.y - .35 * cote) * k) - demi, 2 * demi, 2 * demi).data;
                    const l: [number, number][] = [];
                    for (let i = 0; i < d.length; i += 4) l.push([0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!), i]);
                    l.sort((a, b) => a[0] - b[0]);
                    const cle = c.mur ? 'mur' : 'sol';
                    const [lum, i] = l[Math.floor(l.length / 2)]!;
                    somme[cle] += lum; n[cle]++;
                    for (let j = 0; j < 3; j++) rgb[cle][j]! += d[i + j]!;
                }
                return { mur: somme.mur / n.mur, sol: somme.sol / n.sol, murs: n.mur, sols: n.sol,
                    rgbMur: rgb.mur.map(v => v / n.mur), rgbSol: rgb.sol.map(v => v / n.sol) };
            }, { b64: png, cases: cases.out, cote: cases.cote });
            const ratio = (Math.max(r.mur, r.sol) + 0.05) / (Math.min(r.mur, r.sol) + 0.05);
            const contexte = `${r.murs} cases de mur (L ${r.mur.toFixed(3)}), ${r.sols} de sol (L ${r.sol.toFixed(3)}), ratio ${ratio.toFixed(2)}`;
            test.info().annotations.push({ type: 'contraste', description: contexte });
            console.log(`${id} ${largeur}×${hauteur} : ${contexte}`);
            expect(r.murs, contexte).toBeGreaterThan(2);
            expect(r.sols, contexte).toBeGreaterThan(2);
            expect(ratio, contexte).toBeGreaterThanOrEqual(SEUIL);
            for (const [nom, couleur] of [['murs', r.rgbMur], ['sol', r.rgbSol]] as const) {
                const { teinte, saturation } = tsl(couleur);
                const palette = `${nom} rgb(${couleur.map(v => Math.round(v)).join(', ')}) : teinte ${teinte.toFixed(0)}°, saturation ${saturation.toFixed(2)}`;
                console.log(`${id} ${largeur}×${hauteur} : ${palette}`);
                expect(teinte, `[P12 palette] ${palette}`).toBeGreaterThanOrEqual(TEINTE[0]);
                expect(teinte, `[P12 palette] ${palette}`).toBeLessThanOrEqual(TEINTE[1]);
                expect(saturation, `[P12 palette] ${palette}`).toBeLessThanOrEqual(SATURATION_MAX);
            }
        });
    }
}

test('le temple affiche la découpe de sol de chaque GID et de la pierre sur chaque mur visible', async ({ page }) => {
    const { width, tilewidth, layers } = JSON.parse(readFileSync('content/tiled/temple.json', 'utf8')) as {
        width: number; tilewidth: number; layers: { name: string; data: number[] }[];
    };
    const sol = layers.find(l => l.name === 'sol')!.data;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, ECRANS.temple);
    await expect(page.locator('body')).toHaveAttribute('data-cases-hors-sol', '0');

    const { attendues, affichees } = await page.evaluate(({ sol, width, cote }) => {
        const t = window.__PESTOUILLE_RPG_TEST__! as NonNullable<Window['__PESTOUILLE_RPG_TEST__']> & {
            tuilesTemple?: () => { x: number; y: number; cle: string }[];
        };
        const terrain = t.terrain()!;
        const cases = sol.flatMap((gid, i) => {
            const x = i % width, y = Math.floor(i / width);
            if (!t.caseEcran(x, y)) return [];
            return [{ x, y, cle: terrain[y]![x] === '#' ? 'temple-pierre' : gid === 7 ? 'temple-sol' : 'temple-sol-variante' }];
        });
        const images = (t.tuilesTemple?.() ?? []).flatMap(({ x, y, cle }) =>
            t.caseEcran(x / cote, y / cote) ? [{ x: x / cote, y: y / cote, cle }] : []);
        return { attendues: cases, affichees: images.sort((a, b) => a.y - b.y || a.x - b.x) };
    }, { sol, width, cote: tilewidth * 2 });
    for (const cle of ['temple-sol', 'temple-sol-variante', 'temple-pierre']) {
        const nombre = attendues.filter(c => c.cle === cle).length;
        expect(nombre, cle).toBeGreaterThan(0);
        expect.soft(affichees.filter(c => c.cle === cle)).toHaveLength(nombre);
    }
    expect(affichees).toEqual(attendues);
});

test('le diagnostic du temple détecte un sol dessiné avec la texture du mur', async ({ page }) => {
    await page.addInitScript(() => {
        // La distribution de production expose Phaser avant la création de la scène.
        // On dévie une texture à la fabrique pour éprouver le diagnostic sur l’image réellement créée.
        Object.defineProperty(window, 'Phaser', {
            configurable: true,
            set(phaser: typeof import('phaser')) {
                Object.defineProperty(window, 'Phaser', { configurable: true, writable: true, value: phaser });
                const fabrique = phaser.GameObjects.GameObjectFactory.prototype;
                const image = Reflect.get(fabrique, 'image');
                fabrique.image = function (x, y, cle, cadre) {
                    return image.call(this, x, y, cle === 'temple-sol' || cle === 'temple-dalle' ? 'temple-pierre' : cle, cadre);
                };
            }
        });
    });
    await ouvrir(page, ECRANS.temple);
    await expect.poll(async () => Number(await page.locator('body').getAttribute('data-cases-hors-sol'))).toBeGreaterThan(0);
});
