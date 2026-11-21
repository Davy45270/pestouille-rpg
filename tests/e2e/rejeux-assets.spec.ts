import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ouvrir, type Ecran } from './ecrans-outils';
const attendus = JSON.parse(readFileSync(new URL('./p16-elements-attendus.json', import.meta.url), 'utf8')) as string[];
const rejeux = JSON.parse(readFileSync(new URL('./rejeux-assets.json', import.meta.url), 'utf8')) as (Ecran & { elements: string[] })[];

test('les rejeux déclarés couvrent tous les cadres demandés', () => {
    expect(attendus).toHaveLength(198);
    expect(new Set(rejeux.map(rejeu => rejeu.id)).size).toBe(rejeux.length);
    const couverts = new Set(rejeux.flatMap(rejeu => rejeu.elements));
    expect([...new Set(attendus)].filter(cadre => !couverts.has(cadre))).toEqual([]);
});

for (const { id, chemin, attendre, elements } of rejeux) {
    test(`${id} rend les cadres déclarés`, async ({ page }, info) => {
        const viewport = info.project.use.hasTouch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
        await page.setViewportSize(viewport);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await ouvrir(page, { id, chemin, attendre });
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
        const relever = () => page.evaluate(() => window.__cadresVisibles());
        await expect.poll(relever).toEqual(expect.arrayContaining(elements));
        const cheminCapture = info.outputPath(`${id}.png`);
        await page.screenshot({ path: cheminCapture });
        const cadres = await relever();
        expect(cadres).toEqual(expect.arrayContaining(elements));
        await info.attach(id, { path: cheminCapture, contentType: 'image/png' });
        await info.attach(`${id}-cadres`, { body: JSON.stringify(cadres), contentType: 'application/json' });
    });
}
