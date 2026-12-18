import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import village from '../../public/assets/cartes/personnages-village.json' with { type: 'json' };
import type { AnimationChecks } from '../../web/animation-check';
import type { CrochetTest } from './ecrans-outils';

test('[E299][E277][E272][E510][E508] Phaser charge les atlas, joue chaque cadre de chaque tag et conserve son pivot', async ({ page }) => {
    const expected: AnimationChecks = { atlasManquants: [], animations: {} };
    for (const file of readdirSync('assets/manifests').filter(file => file.endsWith('.json'))) {
        const atlas = file.slice(0, -5);
        const manifeste = atlas.startsWith('v2-pnj-') ? `assets/export/${atlas}.manifest.json` : `assets/manifests/${file}`;
        const { tags } = JSON.parse(readFileSync(manifeste, 'utf8')) as { tags: Record<string, { frames: string[] }> };
        for (const [tag, { frames }] of Object.entries(tags)) {
            const animation = `${atlas}/${tag}`;
            if (!atlas.startsWith('v2-')) {
                expected.animations[animation] = { cadres: [...new Set(frames.map(frame => `${atlas}/${frame}`))], pivot: true };
            }
            const cadresVillage = frames.map(frame => `sprite-${atlas}-${frame.replace(/^sprite-/u, '')}`);
            if (cadresVillage.length && cadresVillage.every(frame => Object.hasOwn(village.frames, frame))) {
                expected.animations[`village/${animation}`] = {
                    cadres: [...new Set(cadresVillage.map(frame => `personnages-village/${frame}`))], pivot: true
                };
            }
        }
    }
    await page.clock.install();
    await page.goto('/?rejeu=village&animations=1');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await page.clock.runFor(15_000);
    const actual = await page.evaluate(() => {
        const hook = window.__PESTOUILLE_RPG_TEST__ as (CrochetTest & { animations(): AnimationChecks | undefined }) | undefined;
        return hook?.animations();
    });
    expect(actual).toEqual(expected);
});
