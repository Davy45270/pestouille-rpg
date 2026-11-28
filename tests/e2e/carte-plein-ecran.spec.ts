import { expect, test } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

for (const [width, height] of [[390, 844], [405, 720], [360, 740]] as const) {
    for (const lieu of ['village', 'foret', 'temple'] as const) {
        test(`la carte du lieu ${lieu} remplit l’écran sous le HUD en ${width}×${height}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await ouvrir(page, ecran(lieu));
            const canvas = page.locator('#scene canvas');
            await expect(canvas).toBeVisible();
            await expect(page.locator('#hud')).toBeVisible();
            const mesures = await canvas.evaluate(el => {
                const cadre = el.getBoundingClientRect();
                const hud = Math.max(...Array.from(document.querySelectorAll('[data-bandeau-lieu], #ouvrir-menus, #hud, #hud .bourse'), e => e.getBoundingClientRect().bottom));
                return { haut: cadre.top, bas: cadre.bottom, largeur: cadre.width, hud, hauteur: innerHeight, viewport: innerWidth };
            });
            expect(mesures.hud, 'hauteur occupée par le HUD').toBeLessThanOrEqual(104);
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

            // Le canvas peut remplir le viewport alors que la caméra laisse une bande de sa couleur d’effacement.
            // On examine le milieu de chaque ligne, à distance des commandes posées dans les coins.
            const png = (await page.screenshot({ scale: 'css' })).toString('base64');
            const bande = await page.evaluate(async ({ png, hud, hauteur, viewport }) => {
                const image = new Image();
                image.src = `data:image/png;base64,${png}`;
                await image.decode();
                const lecture = document.createElement('canvas');
                lecture.width = viewport;
                lecture.height = hauteur;
                const ctx = lecture.getContext('2d')!;
                ctx.drawImage(image, 0, 0);
                const haut = Math.ceil(hud);
                const largeur = Math.floor(viewport / 3);
                const pixels = ctx.getImageData(largeur, haut, largeur, hauteur - haut).data;
                let maximum = 0;
                let suite = 0;
                for (let y = 0; y < hauteur - haut; y++) {
                    let vide = true;
                    for (let x = 0; x < largeur; x++) {
                        const i = (y * largeur + x) * 4;
                        if (pixels[i] !== 19 || pixels[i + 1] !== 31 || pixels[i + 2] !== 51) {
                            vide = false;
                            break;
                        }
                    }
                    suite = vide ? suite + 1 : 0;
                    maximum = Math.max(maximum, suite);
                }
                return maximum;
            }, { png, ...mesures });
            expect(bande, 'plus haute bande sans décor sous le HUD').toBeLessThanOrEqual(8);
        });
    }
}
