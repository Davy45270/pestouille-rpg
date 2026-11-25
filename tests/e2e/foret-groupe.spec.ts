import { expect, test } from '@playwright/test';
import { ouvrir, type BoiteSprite } from './ecrans-outils';

// Arbitrage du 24/11 : le cristal de la source est un décor plein (obstacle C0) ; la file du groupe ne le traverse
// plus et aucun suiveur ne s'arrête sur une case murée.
const recouvrement = (a: BoiteSprite, b: BoiteSprite) =>
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

for (const [largeur, hauteur] of [[412, 488], [1280, 800]] as const) {
    test(`[E1312] source en ${largeur}×${hauteur} : le cristal est visible, sans recouvrement par le groupe`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, { id: 'source', chemin: '/?rejeu=source', attendre: '[data-lieu="foret"]' });
        await expect.poll(() => page.evaluate(() => window.__cadresVisibles())).toContain('e03-objets/sprite-cristal');
        const boites = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()))!;
        expect(boites.landmarks.length, 'le cristal est relevé').toBeGreaterThan(0);
        // Le repère le plus proche de Pestouille est le cristal de la source ; il est entièrement à l'écran.
        const pestouille = boites.units.find(u => u.id === 'pestouille')!;
        const centre = (b: BoiteSprite) => [b.x + b.width / 2, b.y + b.height / 2] as const;
        const distance = (b: BoiteSprite) => Math.hypot(centre(b)[0] - centre(pestouille)[0], centre(b)[1] - centre(pestouille)[1]);
        const cristal = [...boites.landmarks].sort((a, b) => distance(a) - distance(b))[0]!;
        expect(cristal.x >= 0 && cristal.y >= 0 && cristal.x + cristal.width <= boites.width && cristal.y + cristal.height <= boites.height,
            `cristal à l'écran : ${JSON.stringify(cristal)}`).toBe(true);
        const heros = boites.units.filter(u => u.team === 'hero').map(u => ({ id: u.id, aire: recouvrement(cristal, u.affiche ?? u) }));
        await info.attach(`source-${largeur}x${hauteur}`, { body: await page.screenshot(), contentType: 'image/png' });
        expect(heros.filter(h => h.aire > 0), 'membres du groupe qui recouvrent le cristal').toEqual([]);
        expect(boites.groupe?.filter(g => g.muree) ?? [], 'membres sur une case murée').toEqual([]);
    });
}

test('[C0] marche dans la forêt : aucun membre du groupe ne s’arrête sur une case murée', async ({ page }, info) => {
    test.skip(info.project.name !== 'clavier', 'marche au clavier');
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page, { id: 'foret', chemin: '/?rejeu=foret', attendre: '[data-lieu="foret"]' });
    const releve: string[] = [];
    let pas = 0;
    for (const touche of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft',
        'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight'] as const) {
        if (await page.locator('[data-lieu="foret"]').count() === 0 || await page.locator('[data-ecran=combat], [data-ecran=dialogue]').count()) break;
        const avant = `${await page.locator('body').getAttribute('data-x')},${await page.locator('body').getAttribute('data-y')}`;
        await page.keyboard.press(touche);
        await expect.poll(async () => `${await page.locator('body').getAttribute('data-x')},${await page.locator('body').getAttribute('data-y')}`,
            { timeout: 1_500 }).not.toBe(avant).catch(() => undefined);
        const groupe = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()?.groupe)) ?? [];
        expect(groupe.length, 'cases du groupe relevées').toBeGreaterThan(1);
        releve.push(...groupe.filter(g => g.muree).map(g => `${touche} ${g.id} ${g.at.x},${g.at.y}`));
        pas++;
    }
    expect(pas, 'pas joués dans la forêt').toBeGreaterThanOrEqual(6);
    expect(releve, 'membres arrêtés sur une case murée').toEqual([]);
});

// Relecture du 25/11 (côte à côte 062395a) : la caméra visait Pestouille seul et sortait la queue de la file du champ.
// Elle cadre désormais la file entière, sur les 6 formats de la mosaïque.
for (const id of ['foret', 'source'] as const) {
    for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
        test(`[cadrage] ${id} en ${largeur}×${hauteur} : les 4 membres du groupe sont dans le champ`, async ({ page }, info) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, { id, chemin: `/?rejeu=${id}`, attendre: '[data-lieu="foret"]' });
            const boites = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()))!;
            const heros = boites.units.filter(u => u.team === 'hero').map(u => ({ id: u.id, ...(u.affiche ?? u) }));
            await info.attach(`${id}-${largeur}x${hauteur}`, { body: await page.screenshot(), contentType: 'image/png' });
            expect(heros.length, 'membres du groupe').toBe(4);
            const hors = heros.filter(h => h.x < 0 || h.y < 0 || h.x + h.width > boites.width || h.y + h.height > boites.height)
                .map(h => `${h.id} ${Math.round(h.x)},${Math.round(h.y)} ${Math.round(h.width)}×${Math.round(h.height)}`);
            expect(hors, `membres hors champ (écran ${boites.width}×${boites.height})`).toEqual([]);
        });
    }
}

// Relecture du 25/11 (côte à côte 062395a) : Pestouille était dessiné par-dessus le coffre, le panneau et la lanterne de
// l'orée. Ces repères sont des décors pleins : aucun membre du groupe ne se tient dessus, sur les 6 formats. Un membre
// qui passe DEVANT un repère (ses pieds plus bas que la base du repère, d'au moins un quart de sa hauteur) le masque
// normalement : ce n'est pas un défaut.
for (const id of ['foret', 'source'] as const) {
    for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
        test(`[C0] ${id} en ${largeur}×${hauteur} : aucun membre du groupe ne recouvre un repère`, async ({ page }, info) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, { id, chemin: `/?rejeu=${id}`, attendre: '[data-lieu="foret"]' });
            const boites = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()))!;
            expect(boites.reperes?.length ?? 0, 'repères relevés').toBeGreaterThan(0);
            await info.attach(`reperes-${id}-${largeur}x${hauteur}`, { body: await page.screenshot(), contentType: 'image/png' });
            const recouverts = boites.units.filter(u => u.team === 'hero').flatMap(u => (boites.reperes ?? [])
                .filter(r => recouvrement(r, u.affiche ?? u) > 0.25 * r.width * r.height
                    && (u.affiche ?? u).y + (u.affiche ?? u).height < r.y + r.height + 0.25 * r.height)
                .map(r => `${u.id} sur ${r.nom} (${r.lieu}) : ${Math.round(100 * recouvrement(r, u.affiche ?? u) / (r.width * r.height))} %`));
            expect(recouverts, 'repères recouverts par le groupe').toEqual([]);
        });
    }
}

// File en serpent (25/11) : en marchant d'est en ouest à froid, à la source, la file s'étire en largeur. Les 4 membres
// et la case vers laquelle Pestouille marche restent dans le champ, sur les 6 formats ; au besoin, la caméra dézoome.
for (const id of ['source', 'source-est', 'source-ouest'] as const) {
    for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
        test(`[serpent] ${id} en ${largeur}×${hauteur} : la file et la case devant Pestouille sont dans le champ`, async ({ page }, info) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, { id, chemin: `/?rejeu=${id}`, attendre: '[data-lieu="foret"]' });
            const boites = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()))!;
            await info.attach(`serpent-${id}-${largeur}x${hauteur}`, { body: await page.screenshot(), contentType: 'image/png' });
            const heros = boites.units.filter(u => u.team === 'hero').map(u => ({ id: u.id, ...(u.affiche ?? u) }));
            expect(heros.length, 'membres du groupe').toBe(4);
            expect(boites.devant, 'case devant Pestouille relevée').toBeTruthy();
            const hors = [...heros, { id: 'case devant', ...boites.devant! }]
                .filter(h => h.x < -0.5 || h.y < -0.5 || h.x + h.width > boites.width + 0.5 || h.y + h.height > boites.height + 0.5)
                .map(h => `${h.id} ${Math.round(h.x)},${Math.round(h.y)} ${Math.round(h.width)}×${Math.round(h.height)}`);
            expect(hors, `hors champ (écran ${boites.width}×${boites.height})`).toEqual([]);
        });
    }
}

// Relecture du 25/11 (côte à côte 062395a) : au temple, le coffre doré et les leviers étaient empilés sous leurs grilles,
// et la dalle du hall sous le parchemin de l'antichambre voisine. Aucun repère n'en recouvre un autre de plus d'un quart
// (une grille compte, même sur son propre lieu), et aucun membre du groupe ne se tient sur un repère, sur les 6 formats.
for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
    test(`[C0] temple en ${largeur}×${hauteur} : repères ni empilés ni sous le groupe`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, { id: 'temple', chemin: '/?rejeu=temple', attendre: '[data-lieu="temple"]' });
        const boites = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()))!;
        const reperes = boites.reperes ?? [];
        expect(reperes.length, 'repères relevés').toBeGreaterThan(0);
        await info.attach(`temple-${largeur}x${hauteur}`, { body: await page.screenshot(), contentType: 'image/png' });
        const empiles = reperes.flatMap((a, i) => reperes.slice(i + 1).filter(b => (a.lieu !== b.lieu || a.nom === 'grille' || b.nom === 'grille')
            && recouvrement(a, b) > 0.25 * Math.min(a.width * a.height, b.width * b.height)).map(b => `${a.nom} (${a.lieu}) / ${b.nom} (${b.lieu})`));
        expect(empiles, 'repères empilés').toEqual([]);
        // Les dalles et plaques sont au sol : le groupe marche dessus, ce ne sont pas des décors pleins.
        const sousLeGroupe = boites.units.filter(u => u.team === 'hero').flatMap(u => reperes
            .filter(r => !/^(dalle|plaque)-/u.test(r.nom) && recouvrement(r, u.affiche ?? u) > 0.25 * r.width * r.height
                && (u.affiche ?? u).y + (u.affiche ?? u).height < r.y + r.height + 0.25 * r.height)
            .map(r => `${u.id} sur ${r.nom} (${r.lieu})`));
        expect(sousLeGroupe, 'repères sous le groupe').toEqual([]);
    });
}
