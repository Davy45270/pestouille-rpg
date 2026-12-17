import { readFileSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { ecran, ouvrir, type Ecran } from './ecrans-outils';
const attendus = JSON.parse(readFileSync(new URL('./p16-elements-attendus.json', import.meta.url), 'utf8')) as string[];
const rejeux = JSON.parse(readFileSync(new URL('./rejeux-assets.json', import.meta.url), 'utf8')) as (Ecran & { elements: string[] })[];
const provenance = JSON.parse(readFileSync(new URL('../../assets/provenance.json', import.meta.url), 'utf8')) as {
    assets: { id: string; atlas: string; cadre_source?: string }[];
};
const equivalentsVillage = new Map(provenance.assets
    .filter(asset => asset.atlas === 'public/assets/cartes/personnages-village.png')
    .map(asset => [`personnages-village/${asset.id}`, asset.cadre_source]));

test('les rejeux déclarés couvrent tous les cadres demandés', () => {
    expect(attendus).toHaveLength(198);
    expect(new Set(rejeux.map(rejeu => rejeu.id)).size).toBe(rejeux.length);
    const couverts = new Set(rejeux.flatMap(rejeu => rejeu.elements));
    const sources = [...couverts].filter(cadre => cadre.startsWith('personnages-village/')).map(cadre => equivalentsVillage.get(cadre));
    expect(sources.filter(source => source === undefined || !attendus.includes(source))).toEqual([]);
    for (const source of sources) if (source !== undefined) couverts.add(source);
    expect([...new Set(attendus)].filter(cadre => !couverts.has(cadre))).toEqual([]);
});

// Horloge suspendue : chaque PNG est associé aux seules images effectivement affichées à cet instant.
async function capturerCycle(page: Page, info: TestInfo, id: string, elements: string[]) {
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
    const manquants = new Set(elements);
    for (let ms = 0; ms <= 2048 && manquants.size; ms += 64) {
        if (ms) await page.clock.runFor(64);
        const cadres = await page.evaluate(() => window.__cadresVisibles(true));
        const nouveaux = cadres.filter(cadre => manquants.has(cadre));
        if (!nouveaux.length) continue;
        const nom = `${id}-${ms}ms`;
        await info.attach(nom, { body: await page.screenshot(), contentType: 'image/png' });
        await info.attach(`${nom}-cadres`, { body: JSON.stringify(cadres), contentType: 'application/json' });
        for (const cadre of nouveaux) manquants.delete(cadre);
    }
    await page.clock.resume();
    expect([...manquants], id).toEqual([]);
}

test('la vue entière du village montre les décors et les quatre poses des douze habitants', async ({ page }, info) => {
    const habitants = [
        'cochon-moine-soigneur', 'corbeau-saltimbanque', 'enfant-renard', 'garde-renard',
        'garde-zebre', 'girafe-barde', 'medecin-zebre', 'paysan-renard', 'paysan-zebre',
        'paysanne-renard', 'villageoise-lemurienne', 'zebre-cuisinier'
    ];
    const decors = {
        'e03-objets': ['tonneau', 'chaudron', 'pot'],
        'v2-arbre-village': ['arbre', 'barriere', 'souche', 'dalle-grise'],
        'v2-place-sol': ['dalle-ronde', 'dalle-carree'],
        'v2-place': ['fontaine', 'banc', 'lanterne', 'banniere-bleue', 'banniere-rouge', 'panneau-affichage',
            'etal', 'caisses', 'panneau-indicateur', 'pot-fleurs-rose', 'pot-fleurs-blanc']
    };
    const batiments = ['armurier', 'auberge', 'forgeron', 'herboriste', 'maison-paysan', 'puits', 'temple-soigneur'];
    const elements = [
        ...Object.entries(decors).flatMap(([atlas, noms]) => noms.map(nom => `${atlas}/sprite-${nom}`)),
        ...batiments.map(nom => `v2-${nom}/sprite-${nom}`),
        ...habitants.flatMap(nom => ['a', 'b', 'c', 'd'].map(pose => `v2-pnj-${nom}/sprite-${nom}-bas-repos-${pose}`)),
        'redessine/eglantine-terrain'
    ];
    await page.clock.install();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ouvrir(page, ecran('village'));
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await capturerCycle(page, info, 'village', elements);
});

for (const { id, chemin, attendre, elements } of rejeux) {
    test(`${id} rend les cadres déclarés`, async ({ page }, info) => {
        const village = elements.some(cadre => equivalentsVillage.has(cadre));
        if (village) await page.clock.install();
        const viewport = info.project.use.hasTouch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
        await page.setViewportSize(viewport);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await ouvrir(page, { id, chemin, attendre });
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
        const relever = () => page.evaluate(() => window.__cadresVisibles());
        if (village) {
            const sources = elements.flatMap(cadre => equivalentsVillage.get(cadre) ?? []);
            await capturerCycle(page, info, id, [...elements, ...sources]);
        } else {
            await expect.poll(relever).toEqual(expect.arrayContaining(elements));
        }
        const cheminCapture = info.outputPath(`${id}.png`);
        await page.screenshot({ path: cheminCapture });
        const cadres = await relever();
        expect(cadres).toEqual(expect.arrayContaining(elements));
        await info.attach(id, { path: cheminCapture, contentType: 'image/png' });
        await info.attach(`${id}-cadres`, { body: JSON.stringify(cadres), contentType: 'application/json' });
    });
}
