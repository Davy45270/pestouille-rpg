import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { serialize, step, type ReplayLog } from '@pestouille/engine';
import { newCampaign } from '../../apps/web/campaign';
import { data } from '../unit/slice-bot';
import { activer, lancer, ouvrirMenu } from './outils';

const { seed, log } = JSON.parse(readFileSync('web/journal-campagne.json', 'utf8')) as { seed: string; log: ReplayLog };

test('Reprendre conserve le nom d’une créature rencontrée dans le bestiaire', async ({ page }, info) => {
    // Le journal amène la partie au camp après le combat de l’orée.
    let state = newCampaign(data, seed);
    for (const action of log.actions) {
        state = step(state, data, action).state;
        if (state.node === 'forest.camp' && !state.battle) break;
    }
    expect(state.node).toBe('forest.camp');
    expect(state.battle).toBeNull();
    // Ce renfort est révélé par la rencontre. Une recrue ou un ennemi des groupes de base
    // déjà récompensés pourrait rester visible même si les rencontres étaient effacées.
    expect(state.encountered).toContain('groveguard');
    expect(state.bestiary).not.toContain('groveguard');
    const ennemisRecompenses = state.rewardedEncounters.flatMap(id => data.encounters[id]?.foes ?? []);
    expect(ennemisRecompenses.map(ennemi => ennemi.definitionId)).not.toContain('groveguard');

    await page.goto('/');
    await expect(page.locator('#jouer')).toBeVisible();
    // Le chargement de l’écran titre a déjà ouvert le magasin de sauvegardes.
    await page.evaluate(sauvegarde => new Promise<void>((resolve, reject) => {
        const requete = indexedDB.open('pestouille-rpg', 1);
        requete.onerror = () => reject(requete.error ?? new Error('ouverture de la base impossible'));
        requete.onsuccess = () => {
            const db = requete.result;
            const transaction = db.transaction('saves', 'readwrite');
            transaction.oncomplete = () => { db.close(); resolve(); };
            transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('transaction de sauvegarde interrompue')); };
            transaction.objectStore('saves').put(sauvegarde, 'auto');
        };
    }), serialize(state));

    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await lancer(page, info, true);
    await expect(page.locator('body')).toHaveAttribute('data-node', 'forest.camp');
    await ouvrirMenu(page, info, 'Camp');
    const croquis = page.locator('#fiche details').filter({ hasText: 'Croquis de créatures' });
    await activer(page, info, croquis.locator('summary'));
    await expect(croquis.getByText('Garde-bosquet', { exact: true })).toBeVisible();
});
