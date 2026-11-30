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
