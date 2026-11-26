import { expect, test } from '@playwright/test';

/**
 * Caméra immobile une fois l'écran posé (verdict du 26/11) : en 1280×800, sur `?rejeu=ouverture-coffre`, scrollY
 * oscillait de 30 à 45 px en continu. Mesure SANS mouvements réduits : scrollX/scrollY relevés toutes les 100 ms pendant
 * 2 s, après 2,5 s de mise en place ; l'amplitude doit rester sous 1 px du canevas.
 * Rejeux couverts : tous ceux qui posent la caméra d'exploration, en mouvement (marche, trajet, course, envol) ou non.
 */
const REJEUX = ['ouverture-coffre', 'marche-nord', 'marche-sud', 'marche-est', 'marche-ouest', 'source-est', 'source-ouest',
    'trajet-village', 'trajet-temple', 'course-foret', 'course-temple', 'envol-village', 'envol-foret', 'temple-dos', 'repos-sud'];
const FORMATS = [[1280, 800], [390, 844]] as const;

for (const id of REJEUX) {
    for (const [largeur, hauteur] of FORMATS) {
        test(`caméra immobile : ${id} en ${largeur}×${hauteur}`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await page.goto(`/?rejeu=${id}`);
            await expect(page.locator('#scene canvas')).toBeVisible({ timeout: 60_000 });
            await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.etatCamera() ? 1 : 0), { timeout: 30_000 }).toBe(1);
            await page.waitForTimeout(2_500);
            const releves = await page.evaluate(async () => {
                const t = window.__PESTOUILLE_RPG_TEST__!;
                const r: [number, number][] = [];
                for (let i = 0; i <= 20; i++) {
                    const c = t.camera() as { x: number; y: number; zoom: number };
                    r.push([c.x * c.zoom, c.y * c.zoom]);
                    await new Promise(fin => setTimeout(fin, 100));
                }
                return r;
            });
            const ecart = (k: 0 | 1) => Math.max(...releves.map(v => v[k])) - Math.min(...releves.map(v => v[k]));
            console.log(`${id} ${largeur}×${hauteur} : amplitude x ${ecart(0).toFixed(1)} px, y ${ecart(1).toFixed(1)} px`);
            expect(ecart(0), 'amplitude horizontale (px du canevas)').toBeLessThanOrEqual(1);
            expect(ecart(1), 'amplitude verticale (px du canevas)').toBeLessThanOrEqual(1);
        });
    }
}
