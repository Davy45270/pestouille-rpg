import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';
import { activer } from './outils';

async function joindreCapture(page: Page, info: TestInfo, nom: string, cadre: string): Promise<void> {
    const relever = () => page.evaluate(() => window.__cadresVisibles());
    await expect.poll(relever).toContain(cadre);
    const cadres = await relever();
    await info.attach(nom, { body: await page.screenshot(), contentType: 'image/png' });
    await info.attach(`${nom}-cadres`, { body: JSON.stringify(cadres), contentType: 'application/json' });
}

test('[E1502] la réplique surprise de Pestouille change son portrait à gauche', async ({ page }, info) => {
    const attendre = '[data-ecran=dialogue] [data-expression]';
    await ouvrir(page, { id: 'dialogue-pestouille', chemin: '/?rejeu=dialogue-pestouille', attendre });
    const portrait = page.locator(attendre);
    await expect(portrait).toHaveAttribute('data-expression', 'surprise');
    const gauche = await portrait.boundingBox();
    const droite = await page.locator('[data-ecran=dialogue] .parchemin-dialogue').boundingBox();
    expect(gauche!.x + gauche!.width).toBeLessThanOrEqual(droite!.x);
    await joindreCapture(page, info, 'dialogue-pestouille', 'p02-pestouille/sprite-pestouille-expression-surprise');
    const suivante = page.getByRole('button', { name: 'Réplique suivante' });
    for (let i = 0; i < 3; i++) await activer(page, info, suivante);
    await expect(portrait).toHaveAttribute('data-expression', 'joie');
    await joindreCapture(page, info, 'joie-par-defaut', 'p02-pestouille/sprite-pestouille-expression-joie');
});

test('[E1493] le souffle figé montre la boule de feu en route vers l’ennemi', async ({ page }, info) => {
    await ouvrir(page, { id: 'souffle', chemin: '/?rejeu=souffle', attendre: '[data-ecran=combat][data-souffle]' });
    const vols = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.souffle() ?? []);
    expect(vols).toHaveLength(1);
    const vol = vols[0]!;
    expect(vol.cadre).toBe('boule-de-feu');
    await expect(page.locator(`#combattants [data-unit="${vol.cible}"]`)).toBeVisible();
    expect(vol.depart).not.toEqual(vol.arrivee);
    await joindreCapture(page, info, 'souffle', 'p02-pestouille/sprite-boule-de-feu');
});


test('[E1493] un souffle joué atteint sa cible puis libère les commandes du combat', async ({ page }, info) => {
    await ouvrir(page, ecran('combat'));
    const cliquer = (selecteur: string) => activer(page, info, page.locator(`#actions ${selecteur}`));
    await cliquer('[data-cmd=skills]');
    await cliquer('[data-skill=fire_breath]');
    await joindreCapture(page, info, 'viser-le-souffle', 'p02-pestouille/sprite-pestouille-expression-colere');
    await cliquer('[data-target=flameling-2]');
    await cliquer('[data-cmd=defend]');
    await cliquer('[data-cmd=defend]');

    const vol = await page.evaluateHandle(() => {
        const combat = document.querySelector<HTMLElement>('#panneau')!;
        const vols: ReturnType<NonNullable<Window['__PESTOUILLE_RPG_TEST__']>['souffle']> = [];
        const observer = new MutationObserver(() => {
            if (combat.hasAttribute('data-souffle')) vols.push(...window.__PESTOUILLE_RPG_TEST__?.souffle() ?? []);
        });
        observer.observe(combat, { attributes: true, attributeFilter: ['data-souffle'] });
        return { vols, debrancher: () => observer.disconnect() };
    });
    try {
        await cliquer('[data-cmd=defend]');
        await expect.poll(() => vol.evaluate(preuve => preuve.vols.map(vol => vol.cible))).toContain('flameling-2');
        await expect(page.locator('[data-ecran=combat][data-souffle]')).toHaveCount(0);
        await expect.poll(() => page.evaluate(() => window.__cadresVisibles())).not.toContain('p02-pestouille/sprite-boule-de-feu');
        await expect(page.locator('#actions [data-cmd=attack]')).toBeEnabled();
    } finally {
        await vol.evaluate(preuve => { preuve.debrancher(); });
        await vol.dispose();
    }
});


test('Pestouille utilise la pose et le portrait de repos au camp', async ({ page }, info) => {
    await ouvrir(page, ecran('foret'));
    await activer(page, info, page.getByRole('button', { name: 'Se reposer', exact: true }));
    await joindreCapture(page, info, 'pestouille-au-repos', 'p02-pestouille/sprite-pestouille-expression-sommeil');
});
