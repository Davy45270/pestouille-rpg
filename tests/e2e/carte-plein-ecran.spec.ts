import { expect, test } from '@playwright/test';
import { ecran, feuilleE2e, ouvrir } from './ecrans-outils';

for (const [width, height] of [[390, 844], [405, 720], [360, 740], [844, 390], [1280, 800]] as const) {
    for (const lieu of ['village', 'foret', 'temple'] as const) {
        test(`la carte du lieu ${lieu} remplit l’écran sous le HUD en ${width}×${height}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await ouvrir(page, ecran(lieu));
            await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
            const canvas = page.locator('#scene canvas');
            await expect(canvas).toBeVisible();
            await expect(page.locator('#hud')).toBeVisible();
            const mesures = await canvas.evaluate(el => {
                const cadre = el.getBoundingClientRect();
                const hud = Math.max(...Array.from(document.querySelectorAll('[data-bandeau-lieu], #ouvrir-menus, #hud, #hud .bourse'), e => e.getBoundingClientRect().bottom));
                return { haut: cadre.top, bas: cadre.bottom, largeur: cadre.width, hud, hauteur: innerHeight, viewport: innerWidth };
            });
            // Le HUD est agrandi à 150 % sur le bureau par la feuille de style du jeu.
            expect(mesures.hud, 'hauteur occupée par le HUD').toBeLessThanOrEqual(width === 1280 ? 104 * 1.5 : 104);
            expect(Math.abs(mesures.haut), 'le canvas commence en haut du viewport').toBeLessThanOrEqual(1);
            expect(mesures.haut - mesures.hud, 'écart entre le HUD et le canvas').toBeLessThanOrEqual(8);
            expect(Math.abs(mesures.hauteur - mesures.bas), 'écart entre le canvas et le bas du viewport').toBeLessThanOrEqual(8);
            expect(mesures.largeur).toBeGreaterThanOrEqual(.95 * mesures.viewport);

            if (lieu === 'village') {
                const parler = page.locator('#actions [data-interagir="parler"]');
                await expect(parler).toBeVisible();
                const cible = await parler.boundingBox();
                expect(cible!.width).toBeGreaterThanOrEqual(44);
                expect(cible!.height).toBeGreaterThanOrEqual(44);
                expect(cible!.y + cible!.height).toBeLessThanOrEqual(mesures.bas);
                expect(cible!.x + cible!.width / 2).toBeGreaterThan(mesures.viewport / 2);
                expect(cible!.y + cible!.height / 2).toBeGreaterThan(mesures.hauteur / 2);
            }

            // Masquer les superpositions sans changer la mise en page ni les gardes de caméra.
            // Une seule commande visible suffirait à faire passer une colonne vide pour du décor.
            const retirer = await feuilleE2e(page, `
                #entete, #panneau > :not(.scene-habillee), .scene-habillee > :not(#scene), #scene > :not(canvas) {
                    opacity: 0 !important;
                }
            `);
            let png: string;
            try {
                png = (await page.screenshot({ scale: 'css' })).toString('base64');
            } finally {
                await retirer();
            }
            const { occupation, bandes } = await page.evaluate(async png => {
                const image = new Image();
                image.src = `data:image/png;base64,${png}`;
                await image.decode();
                const lecture = document.createElement('canvas');
                const largeur = lecture.width = image.naturalWidth;
                const hauteur = lecture.height = image.naturalHeight;
                const ctx = lecture.getContext('2d')!;
                ctx.drawImage(image, 0, 0);
                const pixels = ctx.getImageData(0, 0, largeur, hauteur).data;
                let decor = 0;
                // Chaque minimum compte les lignes ou colonnes entièrement vides depuis ce bord.
                const bandes = { gauche: largeur, droite: largeur, haut: hauteur, bas: hauteur, horizontale: 0, verticale: 0 };
                const colonnes = new Uint8Array(largeur);
                let lignesVides = 0;
                for (let y = 0; y < hauteur; y++) {
                    const avant = decor;
                    for (let x = 0; x < largeur; x++) {
                        const i = (y * largeur + x) * 4;
                        if (pixels[i] === 19 && pixels[i + 1] === 31 && pixels[i + 2] === 51) continue;
                        decor++;
                        colonnes[x] = 1;
                        bandes.gauche = Math.min(bandes.gauche, x);
                        bandes.droite = Math.min(bandes.droite, largeur - 1 - x);
                        bandes.haut = Math.min(bandes.haut, y);
                        bandes.bas = Math.min(bandes.bas, hauteur - 1 - y);
                    }
                    lignesVides = decor === avant ? lignesVides + 1 : 0;
                    bandes.horizontale = Math.max(bandes.horizontale, lignesVides);
                }
                let colonnesVides = 0;
                for (const occupee of colonnes) {
                    colonnesVides = occupee ? 0 : colonnesVides + 1;
                    bandes.verticale = Math.max(bandes.verticale, colonnesVides);
                }
                return { occupation: decor / (largeur * hauteur), bandes };
            }, png);
            expect.soft(occupation, 'part de l’écran couverte de décor').toBeGreaterThanOrEqual(.95);
            for (const [zone, taille] of Object.entries(bandes)) {
                expect.soft(taille, `bande vide ${zone} (px)`).toBeLessThanOrEqual(8);
            }
        });
    }
}
