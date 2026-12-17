// Décision de David du 30/11 (« oui » après le HUD allégé, #56) : sur téléphone, la carte passe sous le HUD. La bande bleu
// nuit d'environ 100 px qui portait le HUD disparaît ; le bandeau reste translucide (voile ≤ 0,6) et seules les
// pastilles des textes sont opaques. Pestouille et l'habitant à qui l'on parle ne passent jamais sous une pastille ni
// sous un bouton du HUD : au repos, en marchant vers le nord jusqu'au bord, à l'auberge et en dialogue. Si la caméra
// doit garder le meneur sous le HUD, c'est une marge de caméra en haut, pas une bande vide.
import { expect, test, type Page } from '@playwright/test';
import { newGame, serialize, step } from '@pestouille/engine';
import { data, playSlice } from '../unit/slice-bot';
import { activer, allerA, demarrer, emplacement, lancer, ouvrirMenu } from './outils';
import { feuilleE2e } from './ecrans-outils';

const FORMATS = [[360, 569], [390, 844], [405, 720], [360, 740], [844, 390], [1280, 800]] as const;
/** Ce qui cache vraiment la carte : les pastilles des textes, les icônes et les boutons du HUD. */
const OBSTACLES = '[data-bandeau-lieu], #ouvrir-menus, #ouvrir-journal, #hud button, #hud .membre > strong, '
    + '#hud .membre > .illustration, #hud .bourse > *';
/** Couleur d'effacement de la scène (hors carte), relevée par carte-plein-ecran.spec.ts. */
const EFFACEMENT = [19, 31, 51] as const;

/** Hauteur (px CSS) de la bande sans décor en haut de l'écran, HUD masqué le temps de la capture. */
async function bandeHaut(page: Page): Promise<number> {
    const retirer = await feuilleE2e(page, '#entete, #hud, #ouvrir-journal, [data-bandeau-lieu], #ouvrir-menus { visibility: hidden !important; }');
    const png = (await page.screenshot({ scale: 'css' })).toString('base64');
    await retirer();
    return page.evaluate(async ({ png, effacement }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const lecture = document.createElement('canvas');
        lecture.width = innerWidth;
        lecture.height = innerHeight;
        const ctx = lecture.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const largeur = Math.floor(innerWidth / 3);
        const pixels = ctx.getImageData(largeur, 0, largeur, Math.floor(innerHeight / 2)).data;
        let y = 0;
        for (; y < Math.floor(innerHeight / 2); y++) {
            let vide = true;
            for (let x = 0; x < largeur; x++) {
                const i = (y * largeur + x) * 4;
                if (pixels[i] !== effacement[0] || pixels[i + 1] !== effacement[1] || pixels[i + 2] !== effacement[2]) { vide = false; break; }
            }
            if (!vide) break;
        }
        return y;
    }, { png, effacement: EFFACEMENT });
}

/** Ni Pestouille ni l'interlocuteur sous une pastille ou un bouton du HUD. */
async function degages(page: Page, ids: readonly string[], cas: string): Promise<void> {
    const { obstacles, personnages } = await page.evaluate(sel => ({
        obstacles: Array.from(document.querySelectorAll<HTMLElement>(sel))
            .filter(e => e.checkVisibility({ visibilityProperty: true }))
            .map(e => { const b = e.getBoundingClientRect(); return { nom: e.id || e.className || e.tagName, x: b.x, y: b.y, width: b.width, height: b.height }; })
            .filter(b => b.width > 0 && b.height > 0),
        personnages: window.__PESTOUILLE_RPG_TEST__!.pixelsVillage().filter(p => p.genre === 'personnage')
    }), OBSTACLES);
    for (const id of ids) {
        const p = personnages.find(q => q.id.toLowerCase() === id);
        expect(p, `${cas} : boîte de ${id} relevée`).toBeDefined();
        const sous = obstacles.filter(o => p!.x < o.x + o.width && o.x < p!.x + p!.width && p!.y < o.y + o.height && o.y < p!.y + p!.height)
            .map(o => `${o.nom} ${Math.round(o.x)},${Math.round(o.y)} ${Math.round(o.width)}×${Math.round(o.height)}`);
        expect(sous, `${cas} : ${id} (${Math.round(p!.x)},${Math.round(p!.y)} ${Math.round(p!.width)}×${Math.round(p!.height)}) sous le HUD`).toEqual([]);
    }
}

for (const [largeur, hauteur] of FORMATS) {
    test.describe(`carte sous le HUD en ${largeur}×${hauteur}`, () => {
        test.use({ viewport: { width: largeur, height: hauteur } });

        test('au repos et en marchant vers le nord : carte dès y = 0, bandeau translucide, Pestouille dégagé', async ({ page }, info) => {
            await demarrer(page, info, '/?graine=slice');
            await page.waitForTimeout(1_500);
            expect(await bandeHaut(page), 'au repos : bande sans décor en haut (px)').toBe(0);
            const alphas = await page.locator('#hud, #hud .membre, #hud .bourse, #ouvrir-menus, #ouvrir-journal').evaluateAll(elements => {
                const ctx = document.createElement('canvas').getContext('2d')!;
                return elements.map(el => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = getComputedStyle(el).backgroundColor;
                    ctx.fillRect(0, 0, 1, 1);
                    return ctx.getImageData(0, 0, 1, 1).data[3]! / 255;
                });
            });
            expect(Math.max(...alphas), 'voile du bandeau').toBeLessThanOrEqual(.6);
            await degages(page, ['pestouille'], 'au repos');

            // Au clavier, par le plus court chemin, jusqu'à la première rangée jouable (bord nord).
            const body = page.locator('body');
            const terrain = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()))!;
            const premiere = terrain.findIndex(ligne => ligne.includes('.'));
            const depart = [Number(await body.getAttribute('data-x')), Number(await body.getAttribute('data-y'))] as const;
            const precedent = new Map<string, [number, number] | null>([[`${depart[0]},${depart[1]}`, null]]);
            const file: [number, number][] = [[...depart]];
            let but: [number, number] | undefined;
            while (file.length) {
                const [x, y] = file.shift()!;
                if (y === premiere) { but = [x, y]; break; }
                for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]] as const) {
                    const nx = x + dx, ny = y + dy, cle = `${nx},${ny}`;
                    if (terrain[ny]?.[nx] !== '.' || precedent.has(cle)) continue;
                    precedent.set(cle, [x, y]);
                    file.push([nx, ny]);
                }
            }
            expect(but, `une case de la rangée ${premiere} accessible`).toBeDefined();
            const chemin: [number, number][] = [];
            for (let c: [number, number] | null | undefined = but; c; c = precedent.get(`${c[0]},${c[1]}`)) chemin.unshift(c);
            const FLECHES: Record<string, string> = { '0,1': 'ArrowDown', '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,-1': 'ArrowUp' };
            for (let i = 1; i < chemin.length; i++) {
                const [x, y] = chemin[i]!, [px, py] = chemin[i - 1]!;
                await page.keyboard.press(FLECHES[`${x - px},${y - py}`]!);
                await expect(body).toHaveAttribute('data-y', String(y));
                await expect(body).toHaveAttribute('data-x', String(x));
                await page.waitForTimeout(350);
                await degages(page, ['pestouille'], `vers le nord, case ${x},${y}`);
            }
            await page.waitForTimeout(1_500);
            await degages(page, ['pestouille'], `au bord nord (rangée ${premiere})`);
            expect(await bandeHaut(page), 'au bord nord : bande sans décor en haut (px)').toBe(0);
        });

        test("à l'auberge et en dialogue : Pestouille et l'interlocuteur dégagés, carte dès y = 0", async ({ page }, info) => {
            await demarrer(page, info, '/?graine=slice');
            await allerA(page, info, 'village.inn');
            await page.waitForTimeout(1_500);
            await degages(page, ['pestouille'], "à l'auberge");
            expect(await bandeHaut(page), "à l'auberge : bande sans décor en haut (px)").toBe(0);
            const parler = page.getByRole('button', { name: 'Parler', exact: true });
            if (await parler.isVisible()) await activer(page, info, parler);
            else await ouvrirMenu(page, info, 'Parler');
            const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
            await expect(dialogue).toBeVisible();
            const interlocuteur = (await dialogue.getAttribute('data-interlocuteur'))!;
            await page.waitForTimeout(1_500);
            await degages(page, ['pestouille', interlocuteur], 'en dialogue');
            await activer(page, info, page.getByRole('button', { name: 'Fermer', exact: true }));
            await expect(dialogue).toBeHidden();
            await page.waitForTimeout(1_500);
            await degages(page, ['pestouille', interlocuteur], "à l'auberge, après le dialogue");
        });
    });
}

for (const [width, height] of [[390, 844], [360, 740], [844, 390], [1280, 800]] as const) {
    test(`les quatre membres laissent la case nord (9,2) entièrement accessible en ${width}×${height}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height });
        let s = newGame(data, 'graine-1');
        for (const action of playSlice('graine-1').actions) {
            s = step(s, data, action).state;
            if (s.party.length === 4 && s.node === 'village.place') break;
        }
        s.grid = { mapId: data.mapLocations![s.node]!.mapId, at: { x: 9, y: 2 } };
        s.tutorial = ['move'];
        await page.goto('/pilote.html');
        await emplacement(page, serialize(s));
        await page.goto('/');
        await lancer(page, info, true);
        await expect(page.locator('#hud .membre')).toHaveCount(4);
        await expect.poll(() => page.evaluate(() => {
            const grille = window.__PESTOUILLE_RPG_TEST__!.grilleEcran();
            if (!grille) return false;
            const x = grille.gauche + 9 * grille.largeurCase, y = grille.haut + 2 * grille.hauteurCase;
            return [1, grille.largeurCase - 1].every(dx => [1, grille.hauteurCase - 1].every(dy =>
                Boolean(document.elementFromPoint(x + dx, y + dy)?.closest('#scene'))));
        })).toBe(true);
        await degages(page, ['pestouille'], 'groupe complet au nord');
        expect(await bandeHaut(page)).toBe(0);
    });
}
