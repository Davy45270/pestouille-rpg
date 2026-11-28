import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ouvrir, type Ecran } from './ecrans-outils';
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
            await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
            const observes = await page.evaluateHandle(() => {
                const cadres = new Set<string>();
                const fin = performance.now() + 2000;
                const releverImage = () => {
                    for (const cadre of window.__cadresVisibles(true)) cadres.add(cadre);
                    if (performance.now() < fin) requestAnimationFrame(releverImage);
                };
                requestAnimationFrame(releverImage);
                return cadres;
            });
            await page.clock.runFor(2016);
            const cadresJoues = await observes.evaluate(cadres => [...cadres]);
            await observes.dispose();
            await page.clock.resume();
            expect(cadresJoues).toEqual(expect.arrayContaining(elements));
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
