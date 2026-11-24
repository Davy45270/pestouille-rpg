import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { ecran, ouvrir, type BoiteSprite } from './ecrans-outils';
import { mesurerOpacite, releverSprites } from './opacite-sprites';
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

const formats = [
    { width: 390, height: 844, projet: 'tactile', bouleAvant: 40.69 },
    { width: 360, height: 740, projet: 'tactile', bouleAvant: 34.53 },
    { width: 1280, height: 800, projet: 'clavier', bouleAvant: 42.13 }
];

function mesurerSouffle(impact: boolean) {
    const rendu = window.__PESTOUILLE_RPG_TEST__?.boites();
    const dom = document.querySelector('#scene canvas')?.getBoundingClientRect();
    const tir = rendu?.projectiles?.[0];
    const pestouille = rendu?.units.find(sprite => sprite.id === 'pestouille');
    const cible = rendu?.units.find(sprite => sprite.id === tir?.cible);
    if (!rendu || !dom || !tir || !pestouille || !cible) return null;
    if (impact && Math.abs(tir.boule.x + tir.boule.width / 2 - cible.x - cible.width / 2) >= .25) return null;
    const projeter = ({ x, y, width, height }: BoiteSprite) => ({
        x: dom.x + x * dom.width / rendu.width,
        y: dom.y + y * dom.height / rendu.height,
        width: width * dom.width / rendu.width,
        height: height * dom.height / rendu.height
    });
    return {
        boule: projeter(tir.boule),
        trainee: tir.trainee ? projeter(tir.trainee) : null,
        angle: tir.angle,
        pestouille: { ...pestouille, ...projeter(pestouille) },
        ennemi: { ...cible, ...projeter(cible) }
    };
}

function verifierPose({ pestouille, ennemi }: NonNullable<ReturnType<typeof mesurerSouffle>>) {
    const dx = ennemi.x + ennemi.width / 2 - pestouille.x - pestouille.width / 2;
    const dy = ennemi.y + ennemi.height / 2 - pestouille.y - pestouille.height / 2;
    const direction = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'north' : 'south') : (dx < 0 ? 'west' : 'east');
    if (direction === 'north' || direction === 'south') {
        expect.soft(pestouille.atlas).toBe(`pestouille-${direction}`);
        expect.soft(pestouille.cadre).toMatch(new RegExp(`^sprite-pestouille-${direction}-attack-`));
        expect.soft(pestouille.miroir).toBe(false);
    } else {
        expect.soft(pestouille.cadre).toBe('sprite-pestouille-souffle');
        expect.soft(pestouille.miroir).toBe(direction === 'west');
    }
    return direction;
}

for (const { width, height, projet, bouleAvant } of formats) {
    test.describe(`souffle en ${width} × ${height}`, () => {
        test.beforeEach(async ({ page }, info) => {
            test.skip(info.project.name !== projet);
            await page.setViewportSize({ width, height });
        });

        test('le souffle figé montre la pose dirigée et la flamme en vol', async ({ page }, info) => {
            await ouvrir(page, { id: 'souffle', chemin: '/?rejeu=souffle', attendre: '[data-ecran=combat][data-souffle]' });
            const vols = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.souffle() ?? []);
            expect(vols).toHaveLength(1);
            const vol = vols[0]!;
            expect(vol.cadre).toBe('boule-de-feu');
            await expect(page.locator(`#combattants [data-unit="${vol.cible}"]`)).toBeVisible();
            expect(vol.depart).not.toEqual(vol.arrivee);
            await joindreCapture(page, info, 'souffle', 'p02-pestouille/sprite-boule-de-feu');
            const mesures = await page.evaluate(mesurerSouffle, false);
            expect(mesures).not.toBeNull();
            const { boule, trainee, angle } = mesures!;
            await info.attach('mesures du souffle', {
                body: JSON.stringify({ bouleAvant, ...mesures }, null, 2), contentType: 'application/json'
            });
            // L'ennemi visé fait au moins 22 % de la hauteur de la scène (E4, amendé le 24/11) : sur tous les formats, bureau
            // compris, il se tient au-dessus du groupe ; la pose suit la cible, ce que verifierPose contrôle.
            expect.soft(verifierPose(mesures!)).toBe('north');
            expect.soft(Math.min(boule.width, boule.height)).toBeGreaterThanOrEqual(bouleAvant * 2);
            expect.soft(trainee?.width).toBeGreaterThan(0);
            expect.soft(angle ?? Number.NaN).toBeCloseTo(Math.atan2(vol.arrivee.y - vol.depart.y, vol.arrivee.x - vol.depart.x), 4);
        });

        test('hauteur opaque du souffle de dos et du repos dans le même combat', async ({ page }, info) => {
            await ouvrir(page, ecran('combat'));
            const cliquer = (selecteur: string) => activer(page, info, page.locator(`#actions ${selecteur}`));
            await cliquer('[data-cmd=skills]');
            await cliquer('[data-skill=fire_breath]');
            await cliquer('[data-target=mossling-1]');
            await cliquer('[data-cmd=defend]');
            await cliquer('[data-cmd=defend]');

            const repos = await page.evaluate(releverSprites, false);
            if (!repos) throw new Error('Repos absent');
            expect(repos.rendu.units.find(s => s.id === 'pestouille')?.cadre).toMatch(/idle/);
            const [preuve] = await Promise.all([
                page.waitForFunction(releverSprites, true, { timeout: 10_000 }),
                cliquer('[data-cmd=defend]')
            ]);
            const dos = await preuve.jsonValue();
            await preuve.dispose();
            if (!dos) throw new Error('Souffle absent');

            const [auRepos, enAttaque] = await Promise.all([mesurerOpacite(page, repos), mesurerOpacite(page, dos)]);
            await info.attach('hauteurs opaques', {
                body: JSON.stringify({ auRepos, enAttaque }, null, 2), contentType: 'application/json'
            });
            const bas = (s: BoiteSprite) => s.y + s.height;
            const dragonAuRepos = auRepos.find(s => s.id === 'pestouille')!;
            const dragonDeDos = enAttaque.find(s => s.id === 'pestouille')!;
            expect.soft(dragonDeDos.cadre).toMatch(/^sprite-pestouille-north-attack-/);
            expect.soft(Math.abs(dragonDeDos.height / dragonAuRepos.height - 1)).toBeLessThanOrEqual(.10);
            // Le panneau de commandes se replie au lancement. Reprojeter aussi le
            // repos dans l’emplacement au départ du souffle pour comparer à échelle commune.
            const reposAuDepart = dragonAuRepos.height * dragonDeDos.slot.height / dragonAuRepos.slot.height;
            expect.soft(Math.abs(dragonDeDos.height / reposAuDepart - 1)).toBeLessThanOrEqual(.10);
            // Avant le lot 21 (21150ae), le souffle latéral occupait 58 lignes,
            // Borin et Nox au repos 59 et 54, avec des cadres et échelles identiques.
            const proportionAvant = 58 / ((59 + 54) / 2);
            for (const scene of [auRepos, enAttaque]) {
                const dragon = scene.find(s => s.id === 'pestouille')!;
                const borin = scene.find(s => s.id === 'borin')!;
                const nox = scene.find(s => s.id === 'nox')!;
                const reference = (borin.height + nox.height) / 2;
                expect.soft(Math.abs(dragon.height / reference / proportionAvant - 1)).toBeLessThanOrEqual(.10);
                expect.soft(Math.abs(bas(dragon) - bas(borin.slot))).toBeLessThanOrEqual(4);
                for (const autre of scene.filter(s => s !== dragon)) {
                    const ecart = Math.max(autre.x - dragon.x - dragon.width, dragon.x - autre.x - autre.width,
                        autre.y - bas(dragon), dragon.y - bas(autre));
                    expect.soft(ecart).toBeGreaterThanOrEqual(4);
                }
            }
        });

        test('le souffle joué touche le corps visé puis libère les commandes', async ({ page }, info) => {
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
            const impact = page.waitForFunction(mesurerSouffle, true, { timeout: 10_000 })
                .then(async preuve => {
                    const mesures = await preuve.jsonValue();
                    await preuve.dispose();
                    return mesures;
                }, () => null);
            try {
                await cliquer('[data-cmd=defend]');
                await expect.poll(() => vol.evaluate(preuve => preuve.vols.map(vol => vol.cible))).toContain('flameling-2');
                const mesures = await impact;
                expect(mesures, 'la caméra affiche le projectile à l’impact').not.toBeNull();
                const { boule, ennemi } = mesures!;
                verifierPose(mesures!);
                await info.attach('mesures à l’impact', { body: JSON.stringify(mesures, null, 2), contentType: 'application/json' });
                const y = boule.y + boule.height / 2;
                expect(ennemi.id).toBe('flameling-2');
                expect.soft(boule.x).toBeLessThan(ennemi.x + ennemi.width);
                expect.soft(boule.x + boule.width).toBeGreaterThan(ennemi.x);
                expect.soft(boule.y).toBeLessThan(ennemi.y + ennemi.height);
                expect.soft(boule.y + boule.height).toBeGreaterThan(ennemi.y);
                expect.soft(y).toBeGreaterThan(ennemi.y);
                expect.soft(y).toBeLessThan(ennemi.y + ennemi.height / 2 - .1);
                await expect(page.locator('[data-ecran=combat][data-souffle]')).toHaveCount(0);
                const cadres = () => page.evaluate(() => window.__cadresVisibles());
                await expect.poll(cadres).not.toContain('p02-pestouille/sprite-boule-de-feu');
                await expect.poll(cadres).not.toContain('p02-pestouille/sprite-trainee-souffle');
                await expect(page.locator('#actions [data-cmd=attack]')).toBeEnabled();
            } finally {
                await vol.evaluate(preuve => { preuve.debrancher(); });
                await vol.dispose();
            }
        });
    });
}

test('Pestouille utilise la pose et le portrait de repos au camp', async ({ page }, info) => {
    await ouvrir(page, ecran('foret'));
    await activer(page, info, page.getByRole('button', { name: 'Se reposer', exact: true }));
    await joindreCapture(page, info, 'pestouille-au-repos', 'p02-pestouille/sprite-pestouille-expression-sommeil');
});
