import { expect, it } from 'vitest';
import { data } from '../../apps/web/content';
import { etapesDeCampagne, rejeu } from '../../apps/web/rejeu';

// L'écran du boss rejoue la partie d'un joueur (campagne) : avec le groupe complet en Histoire, le Roncier a ses
// 885 PV (420 de référence ajustés au groupe), et c'est ce que montre la jauge, pas les 420 de la tranche.
it('le rejeu « boss » montre le Roncier à 885 PV face au groupe complet, en Histoire', () => {
    expect(etapesDeCampagne.has('boss')).toBe(true);
    const { state } = rejeu('boss', data);
    const roncier = state.battle?.units.find(u => u.boss);
    expect([state.difficulty, state.party.length, roncier?.hp, roncier?.stats.hp]).toEqual(['story', 4, 885, 885]);
});
