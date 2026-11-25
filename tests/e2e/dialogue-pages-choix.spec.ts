import { expect, test, type Page } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

// Relecture du 25/11 (capture 412×488) : sur une page à choix, le parchemin était vide, on ne voyait que le nom et ▼,
// et les deux choix, de largeurs différentes, étaient calés à droite. Chaque page à choix tirée des données montre
// désormais sa question, sans ▼ (qui fermait le dialogue sans réponse), et des choix à largeur égale, sur les 6 formats.
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const;

// Composition (relecture du 25/11, 1280×800 refusé) : portrait flottant dans une colonne trop large, parchemin centré
// dans un aplat vide. Le portrait est collé à gauche (marge du panneau), le parchemin calé sur son haut et presque aussi
// haut, et le panneau épouse son contenu : pas plus de 16 px d'aplat au-dessus ni au-dessous.
async function verifierComposition(page: Page, contexte: string): Promise<void> {
    const m = await page.locator('#fiche[data-ecran="dialogue"]').evaluate((fiche: HTMLElement) => {
        const r = (el: Element | null) => el?.getBoundingClientRect();
        const cs = getComputedStyle(fiche), panneau = fiche.getBoundingClientRect();
        const visible = fiche.querySelector('.dialogue > .portrait-dialogue > img, .dialogue > .portrait-dialogue .decoupe-portrait');
        let portrait = r(visible);
        if (visible instanceof HTMLImageElement && portrait) {
            const ratio = visible.naturalWidth / visible.naturalHeight;
            portrait = new DOMRect(portrait.x, portrait.y, Math.min(portrait.width, portrait.height * ratio), Math.min(portrait.height, portrait.width / ratio));
        }
        const parchemin = r(fiche.querySelector('.parchemin-dialogue'))!;
        const enfants = [...fiche.children].filter(el => !el.classList.contains('cadre') && (el as HTMLElement).offsetParent).map(el => el.getBoundingClientRect());
        return { gauche: panneau.x + parseFloat(cs.paddingLeft), haut: panneau.y + parseFloat(cs.paddingTop),
            bas: panneau.bottom - parseFloat(cs.paddingBottom), portrait: portrait && { x: portrait.x, y: portrait.y, h: portrait.height },
            parchemin: { y: parchemin.y, h: parchemin.height }, basContenu: Math.max(...enfants.map(b => b.bottom)) };
    });
    expect(m.portrait, `${contexte} : portrait`).toBeTruthy();
    const p = m.portrait!;
    expect(Math.abs(p.x - m.gauche), `${contexte} : portrait collé à gauche`).toBeLessThanOrEqual(4);
    expect(Math.abs(p.y - m.parchemin.y), `${contexte} : haut du portrait et du parchemin alignés`).toBeLessThanOrEqual(16);
    expect(m.parchemin.h, `${contexte} : parchemin presque aussi haut que le portrait`).toBeGreaterThanOrEqual(0.85 * p.h);
    expect(Math.min(p.y, m.parchemin.y) - m.haut, `${contexte} : aplat vide au-dessus`).toBeLessThanOrEqual(16);
    expect(m.bas - m.basContenu, `${contexte} : aplat vide au-dessous`).toBeLessThanOrEqual(16);
}

async function pagesChoix(page: Page): Promise<string[]> {
    await ouvrir(page, { id: 'aubepin', chemin: '/?rejeu=aubepin', attendre: '#jeu[data-pages-choix]' });
    return (await page.locator('#jeu').getAttribute('data-pages-choix'))!.split(' ');
}

test('[dialogue] les pages à choix viennent des données', async ({ page }) => {
    const pages = await pagesChoix(page);
    expect(pages).toContain('doyen_choix');
    expect(pages.length).toBeGreaterThanOrEqual(10);
});

for (const [largeur, hauteur] of FORMATS) {
    const format = `${largeur}×${hauteur}`;
    test(`[dialogue] ${format} : chaque page à choix montre sa question, sans ▼, choix à largeur égale`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        for (const id of await pagesChoix(page)) {
            await ouvrir(page, { id, chemin: `/?rejeu=aubepin&evenement=${id}`, attendre: '.choix-dialogue [data-choix]' });
            const fiche = page.locator('#fiche[data-ecran="dialogue"]');
            const replique = fiche.locator('.paroles p');
            await expect(replique, `${id} ${format} : question visible`).toBeVisible();
            expect((await replique.innerText()).trim().length, `${id} ${format} : question non vide`).toBeGreaterThan(10);
            await expect(fiche.locator('[data-replique="suivante"]'), `${id} ${format} : pas de ▼ devant les choix`).toBeHidden();
            const choix = await fiche.locator('.choix-dialogue [data-choix]').evaluateAll(els =>
                els.map(el => el.getBoundingClientRect()).map(({ width, right, bottom }) => ({ width, right, bottom })));
            expect(choix.length, `${id} ${format} : choix`).toBeGreaterThanOrEqual(2);
            const largeurs = choix.map(c => c.width);
            expect(Math.max(...largeurs) - Math.min(...largeurs), `${id} ${format} : choix à largeur égale`).toBeLessThanOrEqual(1);
            const panneau = (await fiche.boundingBox())!;
            expect(Math.max(...choix.map(c => c.bottom)), `${id} ${format} : choix dans le panneau`).toBeLessThanOrEqual(panneau.y + panneau.height + 0.5);
            expect(panneau.height / hauteur, `${id} ${format} : panneau sous la moitié`).toBeLessThanOrEqual(0.5);
            if (await fiche.locator('.dialogue > .portrait-dialogue:not([hidden])').count()) await verifierComposition(page, `${id} ${format}`);
        }
        for (const e of [ecran('dialogue'), { id: 'aubepin', chemin: '/?rejeu=aubepin', attendre: '[data-sprite="aubepin-portrait"]' }]) {
            await ouvrir(page, e);
            await verifierComposition(page, `${e.id} ${format}`);
        }
    });
}
