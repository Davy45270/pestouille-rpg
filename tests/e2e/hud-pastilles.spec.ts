// Décision du 30/11 (accessibilité, PR #50 « HUD allégé ») : chaque texte du HUD d'exploration est posé sur une
// pastille opaque (alpha ≥ 0,85), au plus juste ; le reste du bandeau garde son fond translucide (hud-hauteur.spec.ts).
// Textes : nom du lieu, « Lila · Niv. 4 » de chaque carte, textes de la bourse.
import { expect, test } from '@playwright/test';
import { ECRANS, ouvrir } from './ecrans-outils';

const FORMATS = [[360, 569], [390, 844], [405, 720]] as const;
const TEXTES = '[data-bandeau-lieu], #hud .membre > strong, #hud .bourse > span';

for (const id of ['village', 'foret', 'temple'] as const) {
    for (const [largeur, hauteur] of FORMATS) {
        test(`HUD ${id} en ${largeur}×${hauteur} : chaque texte sur une pastille opaque, au plus juste`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, ECRANS.find(e => e.id === id)!);
            const pastilles = await page.locator(TEXTES).evaluateAll(elements => {
                const ctx = document.createElement('canvas').getContext('2d')!;
                return elements.filter(el => el.checkVisibility({ visibilityProperty: true }) && el.textContent.trim() !== '').map(el => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = getComputedStyle(el).backgroundColor;
                    ctx.fillRect(0, 0, 1, 1);
                    const r = document.createRange(); r.selectNodeContents(el);
                    return { texte: el.textContent.trim().slice(0, 30), alpha: ctx.getImageData(0, 0, 1, 1).data[3]! / 255,
                        boite: el.getBoundingClientRect().width, texteLargeur: r.getBoundingClientRect().width };
                });
            });
            expect(pastilles.length, 'textes du HUD visibles').toBeGreaterThanOrEqual(3);
            for (const p of pastilles) {
                expect(p.alpha, `pastille de « ${p.texte} » (alpha)`).toBeGreaterThanOrEqual(.85);
                expect(p.boite, `pastille de « ${p.texte} » au plus juste (px)`).toBeLessThanOrEqual(p.texteLargeur + 24);
            }
        });
    }
}

for (const id of ['foret', 'combat'] as const) {
    for (const taille of [16, 19, 22]) {
        test(`les noms du groupe tiennent dans leurs cartes à 360 px en ${taille} px (${id})`, async ({ page }) => {
            await page.setViewportSize({ width: 360, height: 740 });
            await ouvrir(page, ECRANS.find(e => e.id === id)!);
            await page.evaluate(async px => {
                document.documentElement.style.setProperty('--taille-texte', `${px}px`);
                await document.fonts.ready;
            }, taille);
            if (id === 'combat') {
                const groupe = (await page.locator('#hud').boundingBox())!;
                const ennemis = (await page.locator('#combattants').boundingBox())!;
                expect(groupe.y + groupe.height).toBeLessThanOrEqual(ennemis.y);
            }
            const noms = page.locator('#hud .membre > strong');
            await expect(noms).toHaveCount(4);
            for (const nom of await noms.all()) {
                const mesure = await nom.evaluate(el => {
                    const plage = document.createRange();
                    plage.selectNodeContents(el);
                    const texte = plage.getBoundingClientRect(), carte = el.parentElement!.getBoundingClientRect();
                    return { px: parseFloat(getComputedStyle(el).fontSize), largeur: texte.width, disponible: carte.width,
                        marge: Math.min(texte.left - carte.left, carte.right - texte.right) };
                });
                expect(mesure.px).toBe(taille);
                expect(mesure.largeur).toBeLessThanOrEqual(mesure.disponible);
                expect(mesure.marge).toBeGreaterThanOrEqual(-.5);
            }
        });
    }
}

for (const [largeur, hauteur] of [[360, 740], [390, 844], [599, 844], [600, 844], [1280, 800]] as const) {
    test(`combat en ${largeur}×${hauteur} : chaque libellé PV et PM tient sur une ligne dans sa carte`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ECRANS.find(e => e.id === 'combat')!);
        await page.evaluate(async () => { await document.fonts.ready; });
        const cartes = page.locator('#hud .membre');
        await expect(cartes).toHaveCount(4);
        for (const troisChiffres of [false, true]) {
            // Conserver les mesures du rejeu avant de modifier uniquement le texte visible.
            if (troisChiffres) await cartes.locator('[data-jauge="pv"] > span:first-child').evaluateAll(labels => {
                for (const label of labels) label.firstChild!.nodeValue = 'PV 888';
            });
            for (const carte of await cartes.all()) {
                for (const type of ['pv', 'pm']) {
                    const label = carte.locator(`[data-jauge="${type}"] > span:first-child`);
                    await expect(label).toBeVisible();
                    const rail = carte.locator(`[data-jauge="${type}"] > .rail`);
                    await expect(rail).toBeVisible();
                    expect((await rail.boundingBox())!.width, `rail ${type} à ${largeur} px`).toBeGreaterThanOrEqual(6);
                    if (troisChiffres && type === 'pv') await expect(label).toHaveText(/^PV 888/);
                    const mesure = await label.evaluate(el => {
                        const cadre = el.closest('.membre')!.getBoundingClientRect();
                        const plage = document.createRange();
                        plage.selectNodeContents(el);
                        const texte = plage.getBoundingClientRect();
                        return {
                            lignes: new Set([...plage.getClientRects()].map(r => r.top)).size,
                            marge: Math.min(texte.left - cadre.left, cadre.right - texte.right,
                                texte.top - cadre.top, cadre.bottom - texte.bottom),
                            px: parseFloat(getComputedStyle(el).fontSize),
                            libelle: el.textContent
                        };
                    });
                    expect(mesure.libelle).toMatch(new RegExp(`^${type.toUpperCase()} \\d+`));
                    expect(mesure.lignes, mesure.libelle).toBe(1);
                    expect(mesure.marge, mesure.libelle).toBeGreaterThanOrEqual(0);
                    expect(mesure.px).toBeGreaterThanOrEqual(16);
                }
            }
        }
    });
}
