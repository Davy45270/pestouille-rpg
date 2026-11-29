// Captures de David du 28/11 (19:53, parvis du temple) : « Passage fermé. » deux fois de suite dans le journal. #48 ne
// donne qu'une ligne par GESTE de glisser ; chaque nouveau geste contre le même obstacle en ajoutait une.
// Exigence : deux gestes de suite contre le même obstacle (glisser au doigt, flèche au clavier) donnent une seule ligne
// « Passage fermé. ».
import { expect, test, type Page } from '@playwright/test';
import { attendreArret, demarrer } from './outils';

type Dir = 'up' | 'down' | 'left' | 'right';
const DECALAGE: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FLECHE: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

/** Un geste vers `dir` : un glisser tenu au doigt, ou une pression de flèche au clavier. */
async function geste(page: Page, auDoigt: boolean, dir: Dir): Promise<void> {
    if (!auDoigt) { await page.keyboard.press(FLECHE[dir]); await page.waitForTimeout(400); await attendreArret(page); return; }
    const [dx, dy] = DECALAGE[dir];
    const scene = (await page.locator('#scene').boundingBox())!;
    const depart = { x: Math.round(scene.x + scene.width / 2), y: Math.round(scene.y + scene.height / 2) };
    const cdp = await page.context().newCDPSession(page);
    const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', decalage = 0) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x: depart.x + dx * decalage, y: depart.y + dy * decalage, id: 1 }]
    });
    try {
        await doigt('touchStart');
        for (let i = 1; i <= 6; i++) await doigt('touchMove', i * 10);
        await page.waitForTimeout(2_500);
        await doigt('touchEnd');
    } finally {
        await cdp.detach();
    }
    await attendreArret(page);
}

test('deux gestes contre le même obstacle : une seule ligne « Passage fermé. »', async ({ page }, info) => {
    const auDoigt = Boolean(info.project.use.hasTouch);
    await page.setViewportSize({ width: 360, height: 569 });
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    const position = async () => `${await body.getAttribute('data-x')},${await body.getAttribute('data-y')}`;
    // Direction du mur le plus proche du départ, en ligne droite.
    const terrain = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()!);
    const x = Number(await body.getAttribute('data-x')), y = Number(await body.getAttribute('data-y'));
    const distance = (dir: Dir) => {
        const [dx, dy] = DECALAGE[dir];
        let d = 1;
        while (d < 32 && terrain[y + dy * d]?.[x + dx * d] === '.') d++;
        return d;
    };
    const dir = (['up', 'down', 'left', 'right'] as const).reduce((a, b) => (distance(b) < distance(a) ? b : a));
    const lignes = () => page.locator('#journal').getByText('Passage fermé.', { exact: true }).count();
    const avant = await lignes();
    // Premier refus : on avance jusqu'à l'obstacle (un glisser y va d'une traite, la flèche case par case).
    for (let i = 0; i < 32 && await lignes() === avant; i++) await geste(page, auDoigt, dir);
    await expect.poll(lignes, { message: `premier refus vers ${dir}` }).toBe(avant + 1);
    const bord = await position();
    // Second geste contre le même obstacle : la ligne n'est pas répétée.
    await geste(page, auDoigt, dir);
    await page.waitForTimeout(1_500);
    expect(await position(), 'le groupe n’a pas bougé').toBe(bord);
    expect(await lignes(), 'lignes « Passage fermé. » après deux gestes').toBe(avant + 1);
});
