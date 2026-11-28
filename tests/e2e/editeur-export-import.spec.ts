import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import { recalerReliefVillage } from '../../packages/content/src/game-data';
import './ecrans-outils';

const generees = JSON.parse(readFileSync('apps/web/pilote-cartes.json', 'utf8')) as {
    nom: string;
    graine: number;
    lignes: string[];
}[];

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
    const exportee = JSON.parse(readFileSync(fichier, 'utf8')) as { layers?: unknown[] };
    expect(exportee.layers?.length, 'calques de la carte exportée').toBeGreaterThan(0);

    await page.locator('#annuler').click();
    await expect.poll(() => lire(page, 'lignes'), { message: 'annuler restaure le relief d’avant' }).toEqual(avant);

    await page.locator('#importer').setInputFiles(fichier);
    await expect(page.locator('#message')).toContainText('Carte importée');
    expect(await lire(page, 'lignes'), 'le relief du fichier est appliqué').toEqual(retouche);
});

const variante = { ...generees[1]!, lignes: recalerReliefVillage('village_lucioles_overworld', generees[1]!.lignes) };
const telecharger = (page: Page, suffixe: string): Promise<Download> =>
    page.waitForEvent('download', { predicate: d => d.suggestedFilename().endsWith(suffixe), timeout: 10_000 });
async function lireExport(telechargement: Download, chemin: string) {
    await telechargement.saveAs(chemin);
    return JSON.parse(readFileSync(chemin, 'utf8')) as {
        tilesets: [{ image: string; imagewidth: number; imageheight: number }];
        properties: { name: string; value: string | number }[];
    };
}

test('[editeur] export portable d’une variante retouchée et réimport sur la même sélection', async ({ page }, info) => {
    await page.goto('/pilote.html');
    await page.locator('#carte').selectOption({ label: variante.nom });
    const avant = await lire(page, 'lignes'), fixe = await lire(page, 'fixe');
    expect(avant).toEqual(variante.lignes);
    const y = avant.findIndex((ligne, j) => Array.from(ligne).some((c, i) => c === '#' && fixe[j]![i] === ','));
    expect(y).toBeGreaterThanOrEqual(0);
    const x = Array.from(avant[y]!).findIndex((c, i) => c === '#' && fixe[y]![i] === ',');
    await page.getByRole('button', { name: 'Herbe' }).click();
    const toile = page.locator('#toile');
    const taille = await toile.evaluate((el: HTMLCanvasElement) => el.width) / avant[0]!.length;
    const position = { x: (x + 0.5) * taille, y: (y + 0.5) * taille };
    await page.locator('#grille').evaluate((el, p) => { el.scrollTo(p.x - el.clientWidth / 2, p.y - el.clientHeight / 2); }, position);
    await toile.click({ position });
    const retouche = avant.map((l, j) => j === y ? l.slice(0, x) + '.' + l.slice(x + 1) : l);
    await expect.poll(() => lire(page, 'lignes')).toEqual(retouche);

    const exporter = page.locator('#exporter');
    const fichiers: Download[] = [];
    const compter = (d: Download): void => { fichiers.push(d); };
    page.on('download', compter);
    const [tmj, png] = await Promise.all([telecharger(page, '.tmj'), telecharger(page, '.png'), exporter.click()]);
    page.off('download', compter);
    expect(fichiers).toHaveLength(2);
    const chemin = info.outputPath(tmj.suggestedFilename());
    const carte = await lireExport(tmj, chemin);
    await png.saveAs(info.outputPath(png.suggestedFilename()));
    const octets = await readFile(info.outputPath(png.suggestedFilename()));
    expect(png.suggestedFilename()).toBe('tuiles.png');
    expect(octets.equals(await readFile('public/assets/cartes/tuiles.png'))).toBe(true);
    expect(carte.tilesets[0]).toMatchObject({
        image: png.suggestedFilename(), imagewidth: octets.readUInt32BE(16), imageheight: octets.readUInt32BE(20)
    });
    const proprietes = [
        { name: 'nom', value: `${variante.nom} (retouchée)` },
        { name: 'graine', value: variante.graine }
    ];
    expect(carte.properties).toEqual(expect.arrayContaining(proprietes.map(p => expect.objectContaining(p))));

    await page.locator('#annuler').click();
    await expect.poll(() => lire(page, 'lignes')).toEqual(avant);
    await page.locator('#importer').setInputFiles(chemin);
    await expect(page.locator('#message')).toContainText('Carte importée');
    expect(await lire(page, 'lignes')).toEqual(retouche);
    const [reexport] = await Promise.all([telecharger(page, '.tmj'), exporter.click()]);
    expect((await lireExport(reexport, info.outputPath('reexport.tmj'))).properties)
        .toEqual(expect.arrayContaining(proprietes.map(p => expect.objectContaining(p))));
});

test('[editeur] changer de carte pendant la lecture abandonne l’import', async ({ page }, info) => {
    await page.addInitScript(() => {
        const signal = new Promise<void>(resolve => {
            window.addEventListener('e2e-reprendre-lecture', () => { resolve(); }, { once: true });
        });
        File.prototype.text = async function (this: File): Promise<string> {
            document.body.dataset.lectureImport = 'attente';
            await signal;
            return Blob.prototype.text.call(this);
        };
    });
    await page.goto('/pilote.html');
    await expect(page.locator('#carte')).toHaveValue('0');
    expect(generees[0]!.lignes).not.toEqual(variante.lignes);
    await page.locator('#importer').setInputFiles('content/cartes-generees/village-1.tmj');
    await expect(page.locator('body')).toHaveAttribute('data-lecture-import', 'attente');
    await page.locator('#carte').selectOption({ label: variante.nom });
    await page.evaluate(() => { window.dispatchEvent(new Event('e2e-reprendre-lecture')); });

    await expect(page.locator('#message')).toHaveText('Import abandonné : la carte sélectionnée a changé pendant la lecture.');
    expect(await lire(page, 'lignes')).toEqual(variante.lignes);
    const [tmj] = await Promise.all([telecharger(page, '.tmj'), page.locator('#exporter').click()]);
    expect((await lireExport(tmj, info.outputPath('selection.tmj'))).properties)
        .toContainEqual(expect.objectContaining({ name: 'nom', value: variante.nom }));
    await page.locator('#annuler').click();
    expect(await lire(page, 'lignes')).toEqual(variante.lignes);
});

test('un import adopte le nom et la graine de la variante exportée', async ({ page }, info) => {
    await page.goto('/pilote.html');
    const liste = page.locator('#carte');
    await liste.selectOption({ label: variante.nom });
    const exporter = page.locator('#exporter');
    const [source] = await Promise.all([telecharger(page, '.tmj'), exporter.click()]);
    const chemin = info.outputPath('variante-source.tmj');
    await source.saveAs(chemin);

    await liste.selectOption({ label: generees[0]!.nom });
    await page.locator('#importer').setInputFiles(chemin);
    await expect(page.locator('#message')).toContainText('Carte importée');
    const [retour] = await Promise.all([telecharger(page, '.tmj'), exporter.click()]);
    const fichier = await lireExport(retour, info.outputPath('variante-importee.tmj'));
    expect(fichier.properties).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'nom', value: variante.nom }),
        expect.objectContaining({ name: 'graine', value: variante.graine })
    ]));
    await page.locator('#annuler').click();
    expect(await lire(page, 'lignes')).toEqual(variante.lignes);
});

test('un premier import qui finit en dernier laisse le second en place', async ({ page }) => {
    await page.addInitScript(() => {
        let appels = 0;
        File.prototype.text = async function (this: File): Promise<string> {
            const id = String(++appels);
            const signal = new Promise<void>(resolve => {
                window.addEventListener(`e2e-lire-${id}`, () => { resolve(); }, { once: true });
            });
            document.body.dataset.importAttente = id;
            await signal;
            const texte = await Blob.prototype.text.call(this);
            requestAnimationFrame(() => { document.body.dataset.importLu = id; });
            return texte;
        };
    });
    await page.goto('/pilote.html');
    const champ = page.locator('#importer');
    const corps = page.locator('body');
    const liberer = (id: string): Promise<void> =>
        page.evaluate(i => { window.dispatchEvent(new Event(`e2e-lire-${i}`)); }, id);
    expect(generees[0]!.lignes).not.toEqual(variante.lignes);

    await champ.setInputFiles('content/cartes-generees/village-1.tmj');
    await expect(corps).toHaveAttribute('data-import-attente', '1');
    await champ.setInputFiles('content/cartes-generees/village-2.tmj');
    await expect(corps).toHaveAttribute('data-import-attente', '2');
    await liberer('2');
    await expect(corps).toHaveAttribute('data-import-lu', '2');
    expect(await lire(page, 'lignes')).toEqual(variante.lignes);
    await liberer('1');
    await expect(corps).toHaveAttribute('data-import-lu', '1');
    expect(await lire(page, 'lignes')).toEqual(variante.lignes);
    await expect(page.locator('#message')).toHaveText('Carte importée : village-2.tmj.');
});
