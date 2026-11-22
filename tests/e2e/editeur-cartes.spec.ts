import { expect, test } from '@playwright/test';
import './ecrans-outils';

// Éditeur de cartes, au doigt en 390×844 : toucher une case, « Jouer », la partie démarre sur CETTE carte.
test('éditeur : une case touchée puis « Jouer » lance la partie sur la carte retouchée', async ({ page }, info) => {
    test.skip(info.project.name !== 'tactile', 'Éditeur tactile : 390×844 seulement');
    const erreurs: string[] = [];
    page.on('pageerror', e => erreurs.push(e.message));
    await page.goto('/pilote.html');
    const toile = page.locator('#toile');
    await expect(toile).toBeVisible();
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    expect((await page.locator('#carte option').count())).toBeGreaterThanOrEqual(4);   // ≥ 3 générées + l'origine

    // Occupation : la page tient dans l'écran sans défiler, la grille prend toute la hauteur restante.
    const occupation = await page.evaluate(() => {
        const g = document.querySelector('#grille')!.getBoundingClientRect();
        return { bas: g.bottom / innerHeight, defile: document.documentElement.scrollHeight > innerHeight + 1,
            largeur: document.documentElement.scrollWidth <= innerWidth };
    });
    expect(occupation.bas).toBeGreaterThanOrEqual(0.95);
    expect(occupation.defile).toBe(false);
    expect(occupation.largeur).toBe(true);
    for (const bouton of await page.locator('.barre button, .barre select, .barre label').all()) {
        const b = await bouton.boundingBox();
        expect(Math.min(b?.width ?? 0, b?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }

    const grille = await page.evaluate(() => document.querySelector<HTMLCanvasElement>('#toile')!.width);
    expect(grille).toBe(32 * 44);
    await page.getByRole('button', { name: 'Herbe' }).tap();

    // Une case libre (non hachurée) qui porte un mur : le pinceau « Herbe » la rend praticable, ce qui ne peut pas
    // rendre la carte injouable. L'éditeur dit quelles cases sont libres (crochet de lecture __EDITEUR__).
    const avant = await page.evaluate(() => (window as unknown as { __EDITEUR__?: { lignes(): string[]; fixe(): string[] } }).__EDITEUR__?.lignes() ?? null);
    const fixe = await page.evaluate(() => (window as unknown as { __EDITEUR__?: { lignes(): string[]; fixe(): string[] } }).__EDITEUR__?.fixe() ?? null);
    if (!avant || !fixe) throw new Error('crochet de l’éditeur absent');
    let x = -1, y = -1;
    for (const [yy, ligne] of avant.entries()) {
        const xx = Array.from(ligne).findIndex((c, i) => c === '#' && fixe[yy]![i] === ',');
        if (xx >= 0) { x = xx; y = yy; break; }
    }
    expect(x, 'une case libre portant un mur').toBeGreaterThanOrEqual(0);
    await page.locator('#grille').evaluate((el, [l, t]) => { el.scrollTo(l!, t!); }, [Math.max(0, x * 44 - 120), Math.max(0, y * 44 - 120)]);
    const r = await toile.boundingBox();
    if (!r) throw new Error('grille absente');
    await page.touchscreen.tap(r.x + (x + 0.5) * 44, r.y + (y + 0.5) * 44);
    const attendu = avant.map((l, yy) => yy === y ? l.slice(0, x) + '.' + l.slice(x + 1) : l);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __EDITEUR__: { lignes(): string[] } }).__EDITEUR__.lignes())).toEqual(attendu);

    await page.screenshot({ path: info.outputPath('editeur-390x844.png') });
    await page.locator('#jouer-carte').tap();
    await page.waitForURL(/[?&]carte=/u);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte() ?? null), { timeout: 30_000 })
        .toEqual(expect.objectContaining({ base: 'village_lucioles_overworld', carteCourante: 'village_lucioles_overworld', pret: true,
            terrain: attendu.map(l => l.replace(/-/gu, '.')) }));
    expect(await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte()?.nom)).toContain('(retouchée)');
    // Les murs de la carte éditée sont dessinés dans l'exploration (sinon : murs invisibles).
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.sprites().filter(s => /bloc-pierre$/u.test(s.cle)).length ?? 0))
        .toBeGreaterThan(0);
    await expect(page.locator('#titre')).toBeHidden();
    await expect(page.locator('[data-lieu]')).toBeVisible();
    expect(await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carteRefusee())).toBeNull();
    await page.screenshot({ path: info.outputPath('partie-carte-editee-390x844.png') });
    expect(erreurs).toEqual([]);
});
