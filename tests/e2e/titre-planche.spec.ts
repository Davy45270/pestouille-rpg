import { expect, test } from '@playwright/test';
import { feuilleE2e } from './ecrans-outils';

// Relecture du 25/11 (côte à côte 062395a) : l'écran titre montrait le village, des héros tranchés aux pieds sans
// rubans de noms ni emblèmes, et des boutons minuscules en 1280×800. Comme la planche (Elements 03) : fond de forêt,
// logo, les quatre héros avec ruban et emblème, des boutons lisibles, sans défilement.
for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
    test(`[titre] ${largeur}×${hauteur} : fond de forêt, héros avec ruban et emblème, boutons lisibles`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.goto('/');
        await expect(page.locator('#jouer')).toBeVisible();
        const releve = await page.evaluate(() => {
            const titre = document.querySelector<HTMLElement>('#titre')!;
            const cadres = [...titre.querySelectorAll<HTMLElement>('[data-cadre]')].map(e => ({ cadre: e.dataset.cadre ?? '', boite: e.getBoundingClientRect() }));
            const jouer = document.querySelector<HTMLElement>('#jouer')!;
            return {
                cadres: cadres.map(c => c.cadre),
                cartes: cadres.filter(c => c.cadre.endsWith('-carte')).map(c => ({ cadre: c.cadre, haut: c.boite.top, bas: c.boite.bottom, hauteur: c.boite.height })),
                police: parseFloat(getComputedStyle(jouer).fontSize), jouer: jouer.getBoundingClientRect().height,
                defile: titre.scrollHeight - titre.clientHeight,
                fond: (() => {
                    const f = titre.querySelector<HTMLElement>('.fond-titre')!, r = f.getBoundingClientRect();
                    const [l] = f.style.aspectRatio.split('/').map(Number);
                    return { echelle: r.width / l!, couvre: r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5 };
                })()
            };
        });
        for (const cadre of ['m01-fonds/sprite-fond-foret', 'e03-portraits/sprite-logo', 'e03-portraits/sprite-pestouille-embleme'])
            expect(releve.cadres, cadre).toContain(cadre);
        expect(releve.cartes.map(c => c.cadre).sort(), 'les quatre héros avec ruban').toEqual(
            ['borin', 'lila', 'nox', 'pestouille'].map(h => `e03-portraits/sprite-${h}-carte`));
        for (const carte of releve.cartes) {
            expect(carte.hauteur, `${carte.cadre} : hauteur ≥ 18 % de l'écran`).toBeGreaterThanOrEqual(0.18 * hauteur);
            expect(carte.haut >= -1 && carte.bas <= hauteur + 1, `${carte.cadre} dans l'écran`).toBe(true);
        }
        expect(releve.police, 'police de « Jouer »').toBeGreaterThanOrEqual(18);
        expect(releve.jouer, 'hauteur de « Jouer »').toBeGreaterThanOrEqual(44);
        expect(releve.defile, 'défilement de l\'écran titre').toBeLessThanOrEqual(0);
        // A2 : fond à un facteur entier, couvrant l'écran.
        expect(Math.abs(releve.fond.echelle - Math.round(releve.fond.echelle)), `fond ×${releve.fond.echelle.toFixed(3)}`).toBeLessThan(0.02);
        expect(releve.fond.couvre, 'fond couvrant l\'écran').toBe(true);
    });
}

for (const [width, height] of [[390, 844], [1280, 800]] as const) {
    test(`[titre] ${width}×${height} : le logo est chargé et visible sur le fond`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/');
        const logo = page.locator('#embleme [data-sprite="logo"]');
        await expect(logo).toBeVisible();
        const releve = await logo.evaluate(async el => {
            const style = getComputedStyle(el);
            // Le logo peut être un cadre d’atlas monté en fond CSS.
            const image = el instanceof HTMLImageElement ? el : new Image();
            if (image !== el) image.src = /^url\("(.*)"\)$/u.exec(style.backgroundImage)?.[1] ?? '';
            await image.decode();
            let opacite = 1;
            for (let ancetre: Element | null = el; ancetre; ancetre = ancetre.parentElement) {
                opacite *= Number(getComputedStyle(ancetre).opacity);
            }
            return {
                largeurNaturelle: image.naturalWidth, opacite, visibilite: style.visibility,
                largeurRendue: el.getBoundingClientRect().width
            };
        });
        expect(releve.largeurNaturelle).toBeGreaterThan(0);
        expect(releve.opacite).toBeGreaterThanOrEqual(0.99);
        expect(releve.visibilite).toBe('visible');
        // La boîte du logo doit mesurer au moins 120 pixels CSS de large à chaque taille d’écran testée.
        expect(releve.largeurRendue).toBeGreaterThanOrEqual(120);

        const options = { scale: 'css', animations: 'disabled' } as const;
        const avec = await logo.screenshot(options);
        const retirer = await feuilleE2e(page, '#embleme [data-sprite="logo"] { opacity: 0 !important; }');
        const sans = await logo.screenshot(options);
        await retirer();
        const part = await page.evaluate(async captures => {
            const [a, b] = await Promise.all(captures.map(async png => {
                const image = new Image();
                image.src = `data:image/png;base64,${png}`;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = image.naturalWidth;
                canvas.height = image.naturalHeight;
                const ctx = canvas.getContext('2d')!;
                ctx.drawImage(image, 0, 0);
                return ctx.getImageData(0, 0, canvas.width, canvas.height);
            }));
            if (a!.width !== b!.width || a!.height !== b!.height) throw new Error('Boîtes du logo différentes');
            let pixelsDifferents = 0;
            for (let i = 0; i < a!.data.length; i += 4) {
                if ([0, 1, 2, 3].some(c => a!.data[i + c] !== b!.data[i + c])) pixelsDifferents++;
            }
            return pixelsDifferents / (a!.width * a!.height);
        }, [avec.toString('base64'), sans.toString('base64')]);
        expect(part, 'part des pixels modifiés par le logo').toBeGreaterThanOrEqual(0.30);
    });
}
