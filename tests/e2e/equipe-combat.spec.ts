// Critère E4 amendé par David le 24/11 : en combat, l'équipe grandit et l'ennemi cède de la place.
// - chaque héros montre au moins 44 px CSS de dessin visible (pixels opaques du cadre affiché, pas la case réservée),
//   sur les 6 formats de P18, y compris 412×488 (téléphone de David, Chrome ouvert) ;
// - un ennemi ordinaire garde au moins 22 % de la hauteur de la scène, sans dépasser 25 % en 412×488 ;
// - le nom le plus long du groupe (« Pestouille ») tient entier dans sa carte du HUD, à distance du bord.
import { expect, test, type Page } from '@playwright/test';
import { ecran, feuilleE2e, ouvrir } from './ecrans-outils';
import { mesurerOpacite, releverSprites } from './opacite-sprites';

const FORMATS: readonly (readonly [number, number])[] = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]];
const DESSIN_HEROS_MIN = 44;
const ENNEMI_MIN = 0.22;
const ENNEMI_MAX_TELEPHONE = 0.25;
// Police de la CI (runbook jeux-depannage : débordement avec DejaVu) : la plus large des polices de repli.
const POLICE_CI = '*{font-family:"DejaVu Sans",Verdana,sans-serif !important}';

/** La police de la CI dès le premier rendu : la mise en page du combat (commandes, bandeaux) se mesure avec elle. */
async function policeCiDesLeDebut(page: Page): Promise<void> {
    await page.addInitScript(css => {
        const poser = () => {
            const f = new CSSStyleSheet();
            f.replaceSync(css);
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, f];
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poser, { once: true });
        else poser();
    }, POLICE_CI);
}

for (const [largeur, hauteur] of FORMATS) {
    test(`[E4] combat en ${largeur}×${hauteur} : héros ≥ ${DESSIN_HEROS_MIN} px de dessin, ennemi ≥ 22 % de la scène`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await policeCiDesLeDebut(page);
        await ouvrir(page, ecran('combat'));
        const hauteurScene = (await page.locator('#scene').boundingBox())!.height;
        await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()?.units
            .filter(u => u.team === 'enemy').length ?? 0)).toBeGreaterThan(0);
        // La mise en page suit le HUD : on laisse la caméra se poser après la police imposée.
        await page.waitForTimeout(300);
        const releve = await page.evaluate(releverSprites, false);
        expect(releve, 'boîtes des sprites exposées').not.toBeNull();
        const equipes = new Map(releve!.rendu.units.map(u => [u.id, u.team]));
        const dessins = await mesurerOpacite(page, releve!);
        const heros = dessins.filter(d => equipes.get(d.id) !== 'enemy');
        expect(heros.length, 'héros en combat').toBeGreaterThan(0);
        const petits = heros.filter(d => Math.min(d.width, d.height) > 0 && d.height < DESSIN_HEROS_MIN)
            .map(d => `${d.id} : ${d.height.toFixed(1)} px`);
        expect(petits, `héros sous ${DESSIN_HEROS_MIN} px de dessin visible`).toEqual([]);
        const ennemis = releve!.rendu.units.filter(u => u.team === 'enemy').map(u => u.height);
        const part = Math.max(...ennemis) * (await page.locator('#scene canvas').boundingBox())!.height
            / releve!.rendu.height / hauteurScene;
        expect(part, 'ennemi ordinaire, part de la hauteur de la scène').toBeGreaterThanOrEqual(ENNEMI_MIN);
        if (largeur === 412 && hauteur === 488) {
            expect(part, 'en 412×488, l’ennemi cède la place à l’équipe').toBeLessThanOrEqual(ENNEMI_MAX_TELEPHONE);
        }
    });
}

test('[E3] en 412×488, « Pestouille » tient entier dans sa carte du HUD, à 2 px au moins du bord', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 488 });
    for (const id of ['village', 'combat'] as const) {
        await ouvrir(page, ecran(id));
        await feuilleE2e(page, POLICE_CI);
        const mesure = await page.locator('#hud .membre').evaluateAll(cartes => cartes.map(carte => {
            const nom = carte.querySelector('strong')!;
            // Le nom seul, sans le niveau qui suit en exploration (il est masqué sur le bandeau fin).
            const texte = document.createRange();
            texte.selectNodeContents(nom.firstChild!);
            const t = texte.getBoundingClientRect();
            const c = carte.getBoundingClientRect();
            return { nom: nom.firstChild!.textContent, gauche: t.left - c.left, droite: c.right - t.right, deborde: nom.scrollWidth > nom.clientWidth };
        }));
        const pestouille = mesure.find(m => m.nom?.startsWith('Pestouille'));
        expect(pestouille, `${id} : carte de Pestouille`).toBeDefined();
        const serres = mesure.filter(m => m.deborde || m.gauche < 2 || m.droite < 2)
            .map(m => `${m.nom} : ${m.gauche.toFixed(1)} / ${m.droite.toFixed(1)} px`);
        expect(serres, `${id} : noms qui touchent le bord de leur carte`).toEqual([]);
    }
});
