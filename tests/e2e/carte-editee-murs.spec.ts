import { expect, test } from '@playwright/test';
import village from '../../content/tiled/village.json' with { type: 'json' };
import table from '../../assets/cartes/tuiles-village.json' with { type: 'json' };
import './ecrans-outils';

test('carte éditée du village : les murs conservés et ajoutés ont un décor ou une tuile impraticable', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/pilote.html');
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    await page.locator('#jouer-carte').click();
    await page.waitForURL(/[?&]carte=/u);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    const carte = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.carte()))!;
    expect(carte.base).toBe('village_lucioles_overworld');
    const mesures = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage());
    const sol = new Map(mesures.filter(m => m.genre === 'sol').map(m => [m.id, m.gid]));
    const objets = new Set(mesures.filter(m => m.genre === 'objet').map(m => m.id));
    const pieds = village.layers.find(l => l.name === 'objets')!.objects!;
    const interieurs: string[] = [];
    for (const [y, ligne] of carte.terrain.entries()) for (const [x, c] of Array.from(ligne).entries()) {
        if (c !== '#' || x === 0 || x === ligne.length - 1 || y === 0 || y === carte.terrain.length - 1) continue;
        const cle = `${x},${y}`;
        interieurs.push(cle);
        expect(sol.has(cle), cle).toBe(true);
        const objet = pieds.find(o => x * 16 >= o.x && x * 16 < o.x + o.width && y * 16 >= o.y && y * 16 < o.y + o.height);
        expect(table.impraticables.includes(sol.get(cle)!) || Boolean(objet && objets.has(objet.name)), cle).toBe(true);
    }
    expect(interieurs.length).toBeGreaterThan(0);
    await expect(page.locator('body')).toHaveAttribute('data-cases-hors-sol', '0');
});
