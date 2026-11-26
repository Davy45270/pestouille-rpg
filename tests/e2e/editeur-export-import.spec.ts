import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import './ecrans-outils';

// Éditeur de cartes : « Annuler » restaure le relief, « Exporter » télécharge la carte, « Importer » applique le
// relief du fichier. P8 (barrière du 25/11) : ces trois gestes pouvaient ne rien faire sans qu'aucun test le voie.
type Editeur = { lignes(): string[]; fixe(): string[] };
const lire = (page: Page, quoi: 'lignes' | 'fixe'): Promise<string[]> =>
    page.evaluate(q => (window as unknown as { __EDITEUR__: Editeur }).__EDITEUR__[q](), quoi);

test('éditeur : retouche, export téléchargé, annulation restaurée, réimport appliqué', async ({ page }, info) => {
    await page.goto('/pilote.html');
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    const avant = await lire(page, 'lignes'), fixe = await lire(page, 'fixe');
    let x = -1, y = -1;
    for (const [yy, ligne] of avant.entries()) {
        const xx = Array.from(ligne).findIndex((c, i) => c === '#' && fixe[yy]![i] === ',');
        if (xx >= 0) { x = xx; y = yy; break; }
    }
    expect(x, 'une case libre portant un mur').toBeGreaterThanOrEqual(0);
    await page.getByRole('button', { name: 'Herbe' }).click();
    const taille = await page.evaluate(() => document.querySelector<HTMLCanvasElement>('#toile')!.width) / avant[0]!.length;
    await page.locator('#toile').click({ position: { x: (x + 0.5) * taille, y: (y + 0.5) * taille } });
    const retouche = avant.map((l, yy) => yy === y ? l.slice(0, x) + '.' + l.slice(x + 1) : l);
    await expect.poll(() => lire(page, 'lignes')).toEqual(retouche);

    const [telechargement] = await Promise.all([page.waitForEvent('download', { timeout: 10_000 }), page.locator('#exporter').click()]);
    expect(telechargement.suggestedFilename()).toMatch(/\.tmj$/u);
    const fichier = info.outputPath('carte.tmj');
    await telechargement.saveAs(fichier);
    const exportee = JSON.parse(await readFile(fichier, 'utf8')) as { layers?: unknown[] };
    expect(exportee.layers?.length, 'calques de la carte exportée').toBeGreaterThan(0);

    await page.locator('#annuler').click();
    await expect.poll(() => lire(page, 'lignes'), { message: 'annuler restaure le relief d’avant' }).toEqual(avant);

    await page.locator('#importer').setInputFiles(fichier);
    await expect(page.locator('#message')).toContainText('Carte importée');
    expect(await lire(page, 'lignes'), 'le relief du fichier est appliqué').toEqual(retouche);
});
