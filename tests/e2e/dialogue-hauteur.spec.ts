import { expect, test, type Page } from '@playwright/test';
import { ecran, feuilleE2e, ouvrir } from './ecrans-outils';

// Second regard agy (25/11, côte à côte 062395a) : en 1280×800, le panneau de dialogue dépassait la moitié de la
// hauteur, avec un portrait géant crénelé et un grand vide. Il reste sous la moitié de l'écran sur les 6 formats.
// Arbitrage du 25/11 (option a') : le portrait occupe au moins 30 % de la hauteur OU 35 % de la largeur, quel que soit
// son ratio. Sur un téléphone en portrait, la colonne du portrait (38 % de la largeur) borne sa hauteur vers 17 % ;
// la largeur fait alors foi. Les 35 % de largeur de l'ancien test ne sont pas une ligne de la matrice de la spec.
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const;

// Écran bas : ni 30 % de la hauteur ni 35 % de la largeur ne tiennent sans que le panneau dépasse la moitié de l'écran.
// Exemption nommée à 25 % de la hauteur, prouvée plus bas : 30 % de hauteur pousserait le panneau au-delà de 50 %
// (53 % au pire, mesuré le 25/11). 412×488 est le téléphone de David : le 25/11, le portrait d'Aubépin y tombait à 0×0.
// 844×390 n'est pas exempté : la preuve y a échoué (47 % au pire avec un portrait à 30 %), il passe donc à 30 %.
const ECRANS_BAS = new Set(['412×488']);

type Mesure = { panneau: number; hauteur: number; largeur: number; portraitPx: number; paroles: number };

async function mesurer(page: Page, [largeur, hauteur]: readonly [number, number]): Promise<Mesure> {
    const fiche = page.locator('#fiche[data-ecran="dialogue"]');
    const image = fiche.locator('.dialogue > .portrait-dialogue img');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    // La boîte visible : l'image elle-même, ou sa découpe quand le portrait est rogné dans un atlas (pas le créneau,
    // qui prend toute la colonne).
    // Une image entière garde son ratio dans sa boîte (object-fit) : on mesure le dessin, pas la boîte.
    const visible = fiche.locator('.dialogue > .portrait-dialogue > img, .dialogue > .portrait-dialogue .decoupe-portrait');
    const portrait = await visible.first().evaluate((el: HTMLElement) => {
        const { width, height } = el.getBoundingClientRect();
        if (!(el instanceof HTMLImageElement)) return { width, height };
        const ratio = el.naturalWidth / el.naturalHeight;
        return { width: Math.min(width, height * ratio), height: Math.min(height, width / ratio) };
    });
    const panneau = (await fiche.boundingBox())!, paroles = (await fiche.locator('.dialogue .paroles').boundingBox())!;
    return { panneau: panneau.height / hauteur, hauteur: portrait.height / hauteur, largeur: portrait.width / largeur,
        portraitPx: portrait.height, paroles: paroles.height };
}

function verifier(m: Mesure, format: string, contexte: string): void {
    expect(m.panneau, `${contexte} : part du panneau dans la hauteur`).toBeLessThanOrEqual(0.5);
    expect(m.paroles, `${contexte} : paroles visibles`).toBeGreaterThan(30);
    if (ECRANS_BAS.has(format)) {
        expect(m.hauteur, `${contexte} : part du portrait dans la hauteur (écran bas)`).toBeGreaterThanOrEqual(0.25);
    }
    else {
        expect(Math.max(m.hauteur / 0.3, m.largeur / 0.35),
            `${contexte} : part du portrait (hauteur ${m.hauteur.toFixed(3)}, largeur ${m.largeur.toFixed(3)})`).toBeGreaterThanOrEqual(1);
    }
}

async function portraits(page: Page): Promise<string[]> {
    await ouvrir(page, { id: 'aubepin', chemin: '/?rejeu=aubepin', attendre: '#jeu[data-portraits-dialogue]' });
    return (await page.locator('#jeu').getAttribute('data-portraits-dialogue'))!.split(' ');
}

test('[dialogue] la liste des portraits vient des données', async ({ page }) => {
    const liste = await portraits(page);
    for (const attendu of ['aubepin-portrait', 'eglantine-portrait', 'lila-portrait', 'pestouille-expression-joie']) {
        expect(liste).toContain(attendu);
    }
});

for (const [largeur, hauteur] of FORMATS) {
    const format = `${largeur}×${hauteur}`;
    test(`[dialogue] ${format} : panneau sous la moitié, portrait lisible, pour chaque interlocuteur`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        for (const portrait of await portraits(page)) {
            await ouvrir(page, { id: portrait, chemin: `/?rejeu=aubepin&portrait=${portrait}`,
                attendre: `.dialogue > .portrait-dialogue [data-sprite="${portrait}"]` });
            verifier(await mesurer(page, [largeur, hauteur]), format, `${portrait} ${format}`);
        }
        for (const id of ['dialogue', 'dialogue-pestouille'] as const) {
            await ouvrir(page, id === 'dialogue' ? ecran(id)
                : { id, chemin: '/?rejeu=dialogue-pestouille', attendre: '[data-ecran=dialogue] [data-expression]' });
            verifier(await mesurer(page, [largeur, hauteur]), format, `${id} ${format}`);
        }
    });
}

// Preuve de l'exemption des écrans bas : forcer chaque portrait à 30 % de la hauteur pousse le panneau au-delà de la
// moitié de l'écran pour au moins un interlocuteur. Si un jour ce n'est plus le cas, l'exemption tombe et ce test le dit.
for (const format of ECRANS_BAS) {
    test(`[dialogue] ${format} : l'exemption est prouvée, 30 % de hauteur ferait déborder le panneau`, async ({ page }) => {
        const [largeur, hauteur] = format.split('×').map(Number) as [number, number];
        await page.setViewportSize({ width: largeur, height: hauteur });
        const cas = [...(await portraits(page)).map(p => ({ id: p, chemin: `/?rejeu=aubepin&portrait=${p}`,
            attendre: `.dialogue > .portrait-dialogue [data-sprite="${p}"]` })), ecran('dialogue'),
            { id: 'dialogue-pestouille', chemin: '/?rejeu=dialogue-pestouille', attendre: '[data-ecran=dialogue] [data-expression]' }];
        let pire = 0;
        for (const e of cas) {
            await ouvrir(page, e);
            await feuilleE2e(page, '.dialogue { --hauteur-portrait: 30dvh !important;'
                + ' grid-template-columns: 31dvh minmax(0, 1fr) !important; }');
            const m = await mesurer(page, [largeur, hauteur]);
            expect(m.hauteur, `${e.id} : portrait forcé à 30 %`).toBeGreaterThanOrEqual(0.295);
            pire = Math.max(pire, m.panneau);
        }
        console.log(`EXEMPTION ${format} : panneau au pire ${(pire * 100).toFixed(1)} % avec un portrait à 30 %`);
        expect(pire, 'au moins un interlocuteur ferait déborder le panneau').toBeGreaterThan(0.5);
    });
}

// Contre-épreuve : l'ancien portrait d'Aubépin, 200 px de haut en 1280×800 (25 %), doit être refusé par la règle.
test('[dialogue] contre-épreuve : un portrait d’Aubépin de 200 px en 1280×800 est refusé', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, { id: 'aubepin', chemin: '/?rejeu=aubepin', attendre: '[data-sprite="aubepin-portrait"]' });
    await feuilleE2e(page, '.dialogue { --hauteur-portrait: 200px !important; }');
    const m = await mesurer(page, [1280, 800]);
    expect(m.portraitPx, 'portrait réduit à 200 px').toBeLessThanOrEqual(201);
    expect(() => { verifier(m, '1280×800', 'contre-épreuve'); }).toThrow(/part du portrait/u);
});

// Verdict P12 du 26/11 (sha b6b7ae4) : en 1280×800, le texte du panneau de dialogue était minuscule ; l'exclusion du zoom
// décidée dans #32 est refusée. Les paroles suivent --echelle-ui (×1,5 dès 1000×680, ×2 dès 1500×950) ; les téléphones
// ne bougent pas. Taille affichée = taille calculée × zoom effectif. Au sha b6b7ae4 : 20 px en 1280×800 (rouge).
for (const [largeur, hauteur, attendu] of [[1280, 800, 1.5], [1600, 1000, 2], [412, 488, 1], [390, 844, 1], [360, 740, 1]] as const) {
    test(`[dialogue] ${largeur}×${hauteur} : paroles à l'échelle ×${attendu} de l'interface`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ecran('dialogue'));
        const { taille, base } = await page.locator('#fiche[data-ecran="dialogue"] .dialogue .paroles').first().evaluate(el => ({
            taille: parseFloat(getComputedStyle(el).fontSize) * el.currentCSSZoom,
            base: parseFloat(getComputedStyle(document.documentElement).fontSize)
        }));
        // 1,25 rem au bureau, 1 rem et plus au téléphone : on compare au rem pour rester indépendant du réglage de texte.
        expect(taille / base, `paroles affichées à ${taille.toFixed(1)} px`).toBeGreaterThanOrEqual(attendu === 1 ? 1 : 1.25 * attendu - .01);
        if (attendu === 1) expect(await page.locator('#fiche[data-ecran="dialogue"] .parchemin-dialogue').evaluate(el => el.currentCSSZoom)).toBe(1);
    });
}
