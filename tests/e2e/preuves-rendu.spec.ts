// Preuves des lignes « rendu » : la scène Phaser suit l'état du moteur, l'interface de combat et ses animations,
// et la comparaison visuelle de la scène de test à trois résolutions fixes.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { DELAI_REJEU, feuilleE2e, ouvrir, ecran, spritesScene } from './ecrans-outils';
import { activer, demarrer, pas } from './outils';

async function scene(page: Page): Promise<Buffer> {
    return page.locator('#scene canvas').screenshot({ animations: 'disabled' });
}

test('[E009][E506] la scène Phaser d’exploration est redessinée à chaque pas du moteur, et seulement alors', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await demarrer(page, info);
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-mode', 'exploration');
    const x = Number(await body.getAttribute('data-x'));
    // Une capture du locator inclut aussi les éléments HTML peints devant lui.
    const restaurer = await feuilleE2e(page, '#entete, #combattants, #hud, #fiche { visibility: hidden }');
    try {
        const hauteurs = await page.locator('#scene canvas').evaluate(canvas => ({
            canevas: canvas.getBoundingClientRect().height,
            scene: canvas.parentElement!.getBoundingClientRect().height
        }));
        expect(Math.abs(hauteurs.canevas - hauteurs.scene), 'canevas dimensionné dès la sortie du titre').toBeLessThanOrEqual(1);
        await page.evaluate(() => new Promise<void>(resolve => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }));
        const avant = await scene(page);
        await page.waitForTimeout(600);
        expect(Buffer.compare(avant, await scene(page)), 'état inchangé : image inchangée').toBe(0);
        await pas(page, info, 'right');
        await expect(body).toHaveAttribute('data-x', String(x + 1));
        await expect.poll(async () => Buffer.compare(avant, await scene(page)), { message: 'le pas du moteur est dessiné' }).not.toBe(0);
    } finally {
        await restaurer();
    }
    // Les images de la scène sont celles que le moteur place : le groupe et les repères du village.
    expect(await spritesScene(page)).toContain('pestouille-east-pestouille-east-idle-a');
});

test('[E509][E508] l’interface de combat montre combattants, PV, PM, commandes et la scène des deux camps', async ({ page }) => {
    await page.goto('/?rejeu=combat');
    await expect(page.locator('#panneau[data-ecran="combat"]')).toBeVisible({ timeout: DELAI_REJEU });
    const lignes = page.locator('#combattants li');
    await expect(lignes).toHaveCount(2);
    await expect(page.locator('#hud .membre')).toHaveCount(4);
    await expect(page.locator('#hud [aria-current="true"]')).toHaveAttribute('data-membre', 'pestouille');
    await expect(page.locator('#combattants li[data-team="enemy"]')).toHaveCount(2);
    await expect(lignes.first()).toContainText(/PV \d+\/\d+/);
    await expect(page.locator('#actions [data-hero]')).toHaveText(/que faire \?/);
    for (const cmd of ['attack', 'skills', 'items', 'defend', 'soothe', 'flee']) await expect(page.locator(`#actions [data-cmd="${cmd}"]`)).toBeVisible();
    await expect(page.locator('#hud [role="progressbar"][data-jauge="pv"]')).toHaveCount(4);
    await expect(page.locator('#hud [role="progressbar"][data-jauge="pm"]')).toHaveCount(4);
    const visibles = await spritesScene(page);
    // Chaque héros a son cadre dans la scène (Pestouille peut y être de profil, en marche).
    for (const id of ['pestouille', 'lila', 'borin', 'nox']) expect(visibles.some(v => v.startsWith(`${id}-`)), `${id} dans ${visibles.join(', ')}`).toBe(true);
    expect(visibles.length).toBeGreaterThanOrEqual(7);
    // Au boss : pas de fuite, et la barre de PV du Roncier.
    await page.goto('/?rejeu=boss');
    await expect(page.locator('#panneau[data-ecran="combat"]')).toBeVisible({ timeout: DELAI_REJEU });
    await expect(page.locator('#actions [data-cmd="flee"]')).toHaveCount(0);
    await expect(page.locator('#combattants [data-boss]')).toBeVisible();
});

test('[E510][E508] une attaque joue l’animation d’attaque du héros dans la scène', async ({ page }, info) => {
    const attaques = new Set<string>(), repos = new Set<string>();
    for (const f of readdirSync('assets/manifests').filter(n => n.endsWith('.json'))) {
        const { tags } = JSON.parse(readFileSync(`assets/manifests/${f}`, 'utf8')) as { tags: Record<string, { frames: string[] }> };
        for (const [tag, { frames }] of Object.entries(tags)) for (const fr of frames) (/\/(attack|breath)$/.test(tag) ? attaques : repos).add(fr.replace(/^sprite-/, ''));
    }
    const propres = [...attaques].filter(f => !repos.has(f));
    expect(propres.length).toBeGreaterThan(0);
    await page.goto('/?rejeu=combat');
    await expect(page.locator('#panneau[data-ecran="combat"]')).toBeVisible({ timeout: DELAI_REJEU });
    expect((await spritesScene(page)).filter(s => propres.includes(s)), 'aucune attaque avant le tour').toEqual([]);
    for (const id of ['pestouille', 'lila', 'borin', 'nox']) {
        await expect(page.locator('#actions [data-hero]')).toHaveAttribute('data-hero', id);
        await activer(page, info, page.locator('#actions [data-cmd="attack"]'));
        await activer(page, info, page.locator('#actions [data-target="flameling-2"]'));
    }
    await expect.poll(async () => (await spritesScene(page)).filter(s => propres.includes(s)).length,
        { intervals: [20, 20, 50, 100], timeout: 3_000, message: 'un cadre d’attaque est affiché' }).toBeGreaterThan(0);
});

for (const [largeur, hauteur] of [[390, 844], [360, 740], [1280, 800]] as const) {
    test(`[E272][E291][E874][E875] scène Phaser de test en ${largeur}×${hauteur} : capture archivée et comparée au pixel près, avec tolérance`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ouvrir(page, ecran('village'));
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
        const textures = await page.evaluate(() => {
            const rendu = window.__PESTOUILLE_RPG_TEST__!;
            return {
                atlasPersonnages: rendu.textureExiste('personnages-village'),
                sol: rendu.textureExiste('village-sol'),
                atlasHeros: rendu.boites()?.units.map(sprite => sprite.atlas)
            };
        });
        expect(textures).toEqual({
            atlasPersonnages: true, sol: true,
            atlasHeros: Array<string>(4).fill('personnages-village')
        });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        expect(await page.evaluate(() => document.documentElement.scrollHeight), 'la page tient dans la hauteur de référence')
            .toBeLessThanOrEqual(hauteur);
        const chemin = info.outputPath(`scene-test-${largeur}x${hauteur}.png`);
        await page.screenshot({ path: chemin, fullPage: true });
        await info.attach(`scene-test-${largeur}x${hauteur}`, { path: chemin, contentType: 'image/png' });
        await expect(page).toHaveScreenshot(`scene-test-${largeur}x${hauteur}.png`, { fullPage: true, maxDiffPixelRatio: 0.01, animations: 'disabled' });
    });
}
