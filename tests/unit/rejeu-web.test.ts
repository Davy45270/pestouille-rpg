import { currentDialogue } from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import { data } from '../../apps/web/content';
import { etapes, graineSlice, journalSlice, rejeu, repliqueExpressive } from '../../apps/web/rejeu';
import { playSlice } from './slice-bot';

describe('écrans de contrôle', () => {
    it('les commandes embarquées proviennent du bot du slice', () => {
        expect(journalSlice.actions).toEqual(playSlice(graineSlice).actions);
    });
    it('[E347] le journal franchit les défaites puis rejoint la fin du slice', () => {
        const victory = rejeu('victoire', data);
        expect(victory.events.flat().filter(event => event.type === 'defeat').length).toBeGreaterThan(0);
        expect(victory.state.finished).toBe(true);
    });
    it('le panneau de contrôle du dialogue montre l’appel d’Églantine par les lucioles', () => {
        const { state } = rejeu('dialogue', data);
        const { event } = currentDialogue(state, data);
        expect(event).toMatchObject({ kind: 'talk', speaker: 'Églantine' });
        const lines = event?.kind === 'talk' ? event.lines : [];
        expect(lines.some(line => /^Églantine.*me retient loin du village/u.test(line))).toBe(true);
    });
    it.each(etapes)('%s est atteint par le moteur avec la même empreinte au second rejeu', etape => {
        const a = rejeu(etape, data), b = rejeu(etape, data);
        expect(a.hash).toBe(b.hash);
        const state = a.state;
        const reached = {
            village: state.node.startsWith('village.') && state.party.length === 4,
            foret: state.node.startsWith('forest.') && !state.battle,
            temple: state.node.startsWith('temple.') && !state.battle,
            combat: !!state.battle && !state.battle.units.some(u => u.boss),
            boss: state.battle?.units.some(u => u.boss) === true,
            recrutement: !!a.cible?.recruitable && a.cible.hp * 100 <= 30 * a.cible.stats.hp,
            dialogue: state.node === data.world.start,
            'dialogue-pestouille': repliqueExpressive(state, data) >= 0,
            souffle: !!state.battle && a.action?.type === 'battle',
            inventaire: state.inventory.root_key === 1,
            carte: state.visited.length > 3,
            victoire: state.finished && state.inventory.first_flame === 1
        };
        expect(reached[etape]).toBe(true);
    });
});
