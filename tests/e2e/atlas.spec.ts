import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { AnimationChecks } from '../../web/animation-check';
import type { CrochetTest } from './ecrans-outils';

test.use({ bypassCSP: false });

test('[E299] Phaser charge les atlas, joue chaque cadre de chaque tag et conserve son pivot', async ({ page }) => {
    const expected: AnimationChecks = { atlasManquants: [], animations: {} };
    for (const file of readdirSync('assets/manifests').filter(file => file.endsWith('.json'))) {
        const { tags } = JSON.parse(readFileSync(`assets/manifests/${file}`, 'utf8')) as { tags: Record<string, { frames: string[] }> };
        for (const [tag, { frames }] of Object.entries(tags)) {
            expected.animations[`${file.slice(0, -5)}/${tag}`] = { cadres: [...new Set(frames)], pivot: true };
        }
    }
    await page.goto('/?rejeu=village&animations=1');
    await expect.poll(() => page.evaluate(() => {
        const hook = window.__PESTOUILLE_RPG_TEST__ as (CrochetTest & { animations(): AnimationChecks | undefined }) | undefined;
        return hook?.animations();
    }), { timeout: 15_000 }).toEqual(expected);
});
