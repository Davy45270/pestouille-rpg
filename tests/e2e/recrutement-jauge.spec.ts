import { expect, test, type Locator } from '@playwright/test';
import { newGame, serialize, step } from '@pestouille/engine';
import { data, playSlice } from '../unit/slice-bot';
import { activer, emplacement, lancer, pas } from './outils';

async function verifierPixels(jauge: Locator, chance: number): Promise<void> {
    const piste = jauge.locator('.piste');
    await piste.scrollIntoViewIfNeeded();
    const boite = await piste.boundingBox();
    expect(boite).not.toBeNull();
    const { x, y, width, height } = boite!;
    // Les pixels au bord de la boîte peuvent couvrir une fraction du cadre.
    const clip = {
        x: Math.ceil(x), y: Math.ceil(y),
        width: Math.floor(x + width) - Math.ceil(x),
        height: Math.floor(y + height) - Math.ceil(y)
    };
    const page = jauge.page();
    const capture = await page.screenshot({ clip, scale: 'css', animations: 'disabled' });
    const mesure = await page.evaluate(async png => {
        type Rect = { x: number; y: number; w: number; h: number };
        const url = '/assets/e04-recrutement';
        const { frames } = await (await fetch(`${url}.json`)).json() as { frames: Record<string, { frame: Rect }> };
        async function lire(src: string): Promise<CanvasRenderingContext2D> {
            const img = new Image();
            img.src = src;
            await img.decode();
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            return ctx;
        }
        const atlas = await lire(`${url}.webp`);
        const palette = (id: string): number[][] => {
            const cadre = frames[`sprite-jauge-${id}`];
            if (!cadre) throw new Error(`Cadre absent : jauge-${id}`);
            const { x, y, w, h } = cadre.frame;
            const pixels = atlas.getImageData(x, y, w, h).data;
            return Array.from({ length: w * h }, (_, i) => Array.from(pixels.subarray(4 * i, 4 * i + 3)));
        };
        const remplissage = palette('remplissage');
        const piste = palette('piste');
        const image = await lire(`data:image/png;base64,${png}`);
        const { width, height } = image.canvas;
        const pixels = image.getImageData(0, 0, width, height).data;
        const proches = (couleurs: number[][], i: number): number =>
            Math.min(...couleurs.map(([r, g, b]) => (r! - pixels[i]!) ** 2 + (g! - pixels[i + 1]!) ** 2 + (b! - pixels[i + 2]!) ** 2));
        let distanceMax = 0;
        let pixelsProches = 0;
        let colonnesRemplies = 0;
        for (let x = 0; x < width; x++) {
            let votes = 0;
            for (let y = 0; y < height; y++) {
                const i = 4 * (y * width + x);
                const plein = proches(remplissage, i);
                const vide = proches(piste, i);
                const distanceCarree = Math.min(plein, vide);
                distanceMax = Math.max(distanceMax, distanceCarree);
                if (distanceCarree <= 24 ** 2) pixelsProches++;
                if (plein < vide) votes++;
            }
            if (votes > height / 2) colonnesRemplies++;
        }
        return {
            distanceMax: Math.sqrt(distanceMax),
            fractionPixelsProches: pixelsProches / (width * height),
            fraction: colonnesRemplies / width
        };
    }, capture.toString('base64'));
    // Le seuil de 98 % laisse quelques pixels de transition à la coupe et dans le WebP quasi sans perte.
    // Le plafond de 48 couvre ces écarts, alors qu'une piste peinte d'une autre couleur s'écarte de plus de 100.
    const diagnostic = `${(mesure.fractionPixelsProches * 100).toFixed(2)} % des pixels à distance RVB ≤ 24 (minimum 98 %), distance maximale ${mesure.distanceMax.toFixed(2)} (plafond 48)`;
    expect(mesure.fractionPixelsProches, diagnostic).toBeGreaterThanOrEqual(0.98);
    expect(mesure.distanceMax, diagnostic).toBeLessThanOrEqual(48);
    expect(Math.abs(mesure.fraction - chance / 100), `remplissage visible ${(mesure.fraction * 100).toFixed(1)} % pour ${chance} %`)
        .toBeLessThanOrEqual(0.04);
}

// La jauge d'affinité du recrutement se remplit à la chance calculée (relecture adverse du 25/11 : `--niveau` était
// posé, mais aucune règle ne le consommait pour `.jauge-affinite` ; la jauge montrait le remplissage imprimé).
test('[recrutement] recrutement : la jauge est remplie à la chance annoncée', async ({ page }) => {
    await page.goto('/?rejeu=recrutement');
    await expect(page.locator('#fiche[data-ecran=recrutement]')).toBeVisible({ timeout: 30_000 });
    const jauge = page.locator('#fiche .jauge-affinite');
    // Le journal de la tranche s’arrête au premier apaisement du tutoriel.
    const chance = 100;
    await expect(jauge).toHaveAttribute('aria-valuenow', String(chance));
    await expect(jauge).toHaveAttribute('data-issue', 'garantie');
    const mesure = await jauge.evaluate(el => {
        const piste = el.querySelector('.piste')!.getBoundingClientRect();
        const remplissage = el.querySelector('.remplissage')!.getBoundingClientRect();
        return remplissage.width / piste.width;
    });
    expect(Math.abs(mesure - chance / 100), `remplissage ${(mesure * 100).toFixed(1)} % pour ${chance} %`).toBeLessThanOrEqual(0.02);
    await verifierPixels(jauge, chance);
});

test('[recrutement] recrutement en campagne : la jauge annonce 40 % pour le Moussin à l’orée', async ({ page }, info) => {
    await page.goto('/?rejeu=combat-oree');
    await activer(page, info, page.locator('#actions [data-cmd="soothe"]'));
    await activer(page, info, page.locator('#actions [data-target="mossling-1"]'));
    const jauge = page.locator('#fiche[data-ecran="recrutement"] .jauge-affinite');
    // Règles de campagne au début de ce combat : base de 40, PV pleins, affinité nulle
    // et Pestouille de niveau 5 face au Moussin de niveau 3.
    await expect(jauge).toHaveAttribute('aria-valuenow', '40');
    await expect(jauge).toHaveAttribute('data-issue', 'tirage');
    await verifierPixels(jauge, 40);
});

test('[recrutement] la réserve pleine indique le camp dès le choix du Moussin', async ({ page }, info) => {
    let s = newGame(data, 'graine-1', 'v1.0');
    for (const action of playSlice('graine-1', data, 'v1.0', true).actions) {
        s = step(s, data, action).state;
        if (s.node === 'village.forest_gate') break;
    }
    expect(s.party).toHaveLength(4);
    const oree = step(s, data, { type: 'use_exit', id: 'exit_next' }).state;
    expect(oree.node).toBe('forest.entry');
    expect(oree.battle).toBeNull();
    const rencontre = step(s, data, { type: 'move', to: 'forest.entry' }).state;
    const feu = rencontre.battle!.units.find(u => u.definitionId === 'flameling')!;
    const reserve = Array.from({ length: 30 }, (_, i) => ({
        id: `flameling#${i + 1}`, definitionId: feu.definitionId, name: 'Flammèche', level: feu.level,
        xp: 0, hp: 1, mp: 0, creature: { stats: feu.stats, element: feu.element }
    }));
    await page.goto('/pilote.html');
    await emplacement(page, serialize({ ...oree, reserve }));
    await page.goto('/');
    await lancer(page, info, true);
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'exploration');
    await pas(page, info, 'up');
    await expect(page.locator('body')).toHaveAttribute('data-mode', 'combat');
    await activer(page, info, page.locator('#actions [data-cmd="soothe"]'));
    await activer(page, info, page.locator('#actions [data-target="mossling-1"]'));
    const fiche = page.locator('#fiche[data-ecran="recrutement"]');
    const message = 'Réserve pleine : libère une place au camp';
    await expect(fiche.getByRole('meter', { name: message })).toHaveAttribute('data-issue', 'refusee');
    await expect(fiche.getByText(message, { exact: true })).toBeVisible();
});
