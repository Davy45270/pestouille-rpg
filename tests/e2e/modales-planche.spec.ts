import { expect, test, type Page } from '@playwright/test';

// Relecture du côte à côte 062395a (25/11) et second regard agy : la modale de recrutement était un panneau crème
// (coins bleu nuit des boutons visibles, ni cœurs, ni jauge, ni affinités) ; la victoire, un panneau crème au titre
// aligné à gauche, sans coche ni cases. Comme Elements 04 : recrutement sur panneau bleu nuit bordé d'or, ruban de
// titre centré, cœurs, jauge et affinités en icônes ; victoire sur parchemin, titre centré, coche, récompenses en cases.
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const;

async function releve(page: Page) {
    return page.evaluate(() => {
        const fiche = document.querySelector<HTMLElement>('#fiche')!;
        const lum = (c: string) => {
            const [r, g, b] = (c.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']).map(Number);
            return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255;
        };
        const fond = getComputedStyle(fiche.querySelector('.contenu-modale') ?? fiche).backgroundColor;
        const fondFiche = getComputedStyle(fiche).backgroundColor;
        const titre = fiche.querySelector<HTMLElement>('h2')!;
        const boite = fiche.getBoundingClientRect();
        return {
            fond: lum(fond.startsWith('rgba(0, 0, 0, 0)') ? fondFiche : fond),
            titreCentre: getComputedStyle(titre).textAlign === 'center',
            cadres: [...fiche.querySelectorAll<HTMLElement>('[data-cadre]')].map(e => e.dataset.cadre ?? ''),
            texte: fiche.textContent,
            dedans: boite.top >= -1 && boite.left >= -1 && boite.bottom <= innerHeight + 1 && boite.right <= innerWidth + 1,
            defile: fiche.scrollHeight - fiche.clientHeight
        };
    });
}

for (const [largeur, hauteur] of FORMATS) {
    test(`[modales] recrutement en ${largeur}×${hauteur} : panneau bleu nuit, cœurs, jauge et affinités de la planche`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.goto('/?rejeu=recrutement');
        await expect(page.locator('#fiche[data-ecran=recrutement]')).toBeVisible({ timeout: 30_000 });
        const r = await releve(page);
        expect(r.fond, 'fond bleu nuit').toBeLessThan(0.3);
        expect(r.titreCentre, 'ruban de titre centré').toBe(true);
        expect(r.cadres.filter(c => c === 'e04-recrutement/sprite-coeur').length, 'trois cœurs').toBe(3);
        expect(r.cadres, 'jauge').toContain('e04-recrutement/sprite-jauge');
        expect(r.cadres.some(c => /e04-recrutement\/sprite-fleche-|e04-recrutement\/sprite-tiret/.test(c)), 'affinités en icônes').toBe(true);
        expect(r.cadres.filter(c => c.startsWith('e04-recrutement/sprite-affinite-')).length, 'éléments eau, feu, terre').toBe(3);
        expect(r.texte).toMatch(/Recruter .+ dans l’équipe ?/);
        expect(r.dedans, 'modale entière dans l\'écran').toBe(true);
        expect(r.defile, 'sans défilement').toBeLessThanOrEqual(0);
    });
    test(`[modales] victoire en ${largeur}×${hauteur} : parchemin, titre centré, coche et récompenses en cases`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.goto('/?rejeu=victoire');
        await expect(page.locator('#fiche[data-ecran=victoire]')).toBeVisible({ timeout: 30_000 });
        const r = await releve(page);
        expect(r.fond, 'fond parchemin').toBeGreaterThan(0.7);
        expect(r.titreCentre, 'titre centré').toBe(true);
        for (const cadre of ['e04-recrutement/sprite-coche', 'e04-recrutement/sprite-exp']) expect(r.cadres, cadre).toContain(cadre);
        expect(r.texte).toContain('Récompenses');
        const cases = await page.locator('#fiche .recompenses li .case-recompense').count();
        expect(cases, 'chaque récompense dans une case').toBe(await page.locator('#fiche .recompenses li').count());
        expect(r.texte, 'gain d’expérience').toMatch(/\d+/);
        expect(r.dedans, 'modale entière dans l\'écran').toBe(true);
        expect(r.defile, 'sans défilement').toBeLessThanOrEqual(0);
    });
}
