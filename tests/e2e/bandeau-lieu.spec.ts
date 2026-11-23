// Bandeau du nom de lieu, sur téléphone (390×844) : lisible et entier dans les trois lieux du slice.
// Défaut signalé : le nom du lieu était dessiné trop petit dans la scène et illisible sur téléphone.
//
// CONTRAT DOM EXIGÉ
// - Dans `[data-lieu="village|foret|temple"]`, un élément HTML `[data-bandeau-lieu]` visible (le bandeau doré)
//   dont le texte est le nom du lieu : « Village des Lucioles », « Forêt des Murmures », « Temple des Racines ».
//   Le nom est du texte HTML (mesurable), pas du texte peint dans le canevas.
// - Taille de police : `getComputedStyle().fontSize` ≥ 20 px, et ≥ 20 px une fois appliquées les
//   transformations CSS des ancêtres (taille réellement rendue).
// - Aucun rognage : `scrollWidth <= clientWidth` et `scrollHeight <= clientHeight` sur le bandeau ; le texte reste
//   dans la boîte de chaque ancêtre qui découpe (`overflow` non visible) ; la boîte du bandeau est dans le viewport.
// Police : comme en CI (DejaVu), sauf si le jeu charge sa propre police web pour le bandeau.
import { expect, test } from '@playwright/test';
import { ecran, feuilleE2e, ouvrir } from './ecrans-outils';

const LIEUX = [
    { id: 'village', nom: 'Village des Lucioles' },
    { id: 'foret', nom: 'Forêt des Murmures' },
    { id: 'temple', nom: 'Temple des Racines' }
] as const;

test.describe('bandeau de lieu en 390×844', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    for (const lieu of LIEUX) {
        test(`${lieu.id} : le nom du lieu fait au moins 20 px et n'est pas rogné`, async ({ page }, info) => {
            test.skip(info.project.name !== 'tactile', 'mesure téléphone : jouée une fois, dans le projet tactile');
            await ouvrir(page, ecran(lieu.id));
            const bandeau = page.locator(`[data-lieu="${lieu.id}"] [data-bandeau-lieu]`);
            await expect(bandeau).toHaveCount(1);
            await expect(bandeau).toBeVisible();
            await expect(bandeau).toHaveText(lieu.nom);
            // Police de la CI, sauf police web chargée par le jeu pour ce bandeau (runbook : débordement DejaVu).
            const policeWeb = await bandeau.evaluate(el => {
                const premiere = (getComputedStyle(el).fontFamily.split(',')[0] ?? '').replace(/["']/g, '').trim();
                const chargees = new Set(Array.from(document.fonts).filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '').trim()));
                return chargees.has(premiere);
            });
            if (!policeWeb) await feuilleE2e(page, '[data-bandeau-lieu],[data-bandeau-lieu] *{font-family:"DejaVu Sans",Verdana,sans-serif !important}');
            const m = await bandeau.evaluate(el => {
                const h = el as HTMLElement;
                const r = h.getBoundingClientRect();
                // offsetWidth est arrondi à l'entier : une largeur fractionnaire (fit-content) n'est pas une transformation.
                const echelle = h.offsetWidth > 0 && Math.abs(r.width - h.offsetWidth) >= 1 ? r.width / h.offsetWidth : 1;
                const range = document.createRange();
                range.selectNodeContents(h);
                const t = range.getBoundingClientRect();
                const rognePar: string[] = [];
                for (let a = h.parentElement; a; a = a.parentElement) {
                    const cs = getComputedStyle(a);
                    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
                    const b = a.getBoundingClientRect();
                    if (t.left < b.left - 0.5 || t.right > b.right + 0.5 || t.top < b.top - 0.5 || t.bottom > b.bottom + 0.5) rognePar.push(a.tagName + (a.id ? `#${a.id}` : ''));
                }
                return {
                    calculee: parseFloat(getComputedStyle(h).fontSize), effective: parseFloat(getComputedStyle(h).fontSize) * echelle,
                    scrollWidth: h.scrollWidth, clientWidth: h.clientWidth, scrollHeight: h.scrollHeight, clientHeight: h.clientHeight,
                    boite: { gauche: r.left, droite: r.right, haut: r.top, bas: r.bottom }, texte: { gauche: t.left, droite: t.right, haut: t.top, bas: t.bottom },
                    vw: innerWidth, vh: innerHeight, rognePar
                };
            });
            expect(m.calculee, 'taille calculée (getComputedStyle)').toBeGreaterThanOrEqual(20);
            expect(m.effective, 'taille rendue (transformations comprises)').toBeGreaterThanOrEqual(20);
            expect(m.scrollWidth, 'pas de rognage horizontal').toBeLessThanOrEqual(m.clientWidth);
            expect(m.scrollHeight, 'pas de rognage vertical').toBeLessThanOrEqual(m.clientHeight);
            expect(m.rognePar, 'aucun ancêtre ne découpe le texte').toEqual([]);
            for (const b of [m.boite, m.texte]) {
                expect(b.gauche, 'dans le viewport à gauche').toBeGreaterThanOrEqual(0);
                expect(b.haut, 'dans le viewport en haut').toBeGreaterThanOrEqual(0);
                expect(b.droite, 'dans le viewport à droite').toBeLessThanOrEqual(m.vw);
                expect(b.bas, 'dans le viewport en bas').toBeLessThanOrEqual(m.vh);
            }
        });
    }
});

// Le nom du lieu tient sur une ligne et ne recouvre pas les cartes du groupe, sur les formats de téléphone.
test.describe('bandeau de lieu et cartes du groupe', () => {
    test.use({ hasTouch: true, isMobile: true });
    for (const [width, height] of [[360, 740], [390, 844], [412, 488], [390, 664], [844, 390]] as const) {
        for (const lieu of LIEUX) {
            test(`${lieu.id} en ${width}×${height} : le nom tient sur une ligne, au-dessus des cartes du groupe`, async ({ page }, info) => {
                test.skip(info.project.name !== 'tactile', 'mesure téléphone : projet tactile');
                await page.setViewportSize({ width, height });
                await ouvrir(page, ecran(lieu.id));
                const m = await page.locator(`[data-lieu="${lieu.id}"] [data-bandeau-lieu]`).evaluate(el => {
                    const r = el.getBoundingClientRect(), hud = document.querySelector('#hud')?.getBoundingClientRect();
                    const ligne = parseFloat(getComputedStyle(el).lineHeight);
                    const range = document.createRange();
                    range.selectNodeContents(el);
                    return { lignes: Math.round(range.getBoundingClientRect().height / ligne), bas: r.bottom, hudHaut: hud?.top ?? Infinity };
                });
                expect(m.lignes, 'lignes du nom du lieu').toBe(1);
                expect(m.bas, 'le bandeau s’arrête au-dessus des cartes du groupe').toBeLessThanOrEqual(m.hudHaut);
            });
        }
    }
});
