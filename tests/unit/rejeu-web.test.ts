import { currentDialogue } from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import campagne from '../../web/journal-campagne.json';
import { campaignRuleset } from '../../apps/web/campaign';
import { data } from '../../apps/web/content';
import { etapes, graineSlice, journalSlice, rejeu, repliqueExpressive } from '../../apps/web/rejeu';
import { playSlice } from './slice-bot';

describe('écrans de contrôle', () => {
    it('les commandes embarquées proviennent du bot du slice', () => {
        expect(journalSlice.actions).toEqual(playSlice(graineSlice).actions);
    });
    it('le journal de campagne reprend toutes les commandes du bot, jusqu’à la fin de la partie (Roncier compris)', () => {
        const { actions } = playSlice(campagne.seed, data, campaignRuleset, true);
        expect(campagne.log.actions).toEqual(actions);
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
        const dialogue = currentDialogue(state, data).event;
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
            victoire: state.finished && state.inventory.first_flame === 1,
            lisiere: state.node === 'village.forest_gate',
            pont: state.node === 'forest.temple_gate',
            blocs: state.node === 'temple.blocks' && state.puzzle?.kind === 'blocks',
            aubepin: dialogue?.kind === 'talk' && dialogue.speaker === 'Aubépin',
            'village-inventaire': state.node === 'village.place' && state.party.length === 1,
            'camp-inventaire': state.node === 'forest.camp' && !state.battle,
            'roncier-rejetons': !!state.battle?.units.some(u => u.id.startsWith('rejeton') && u.hp > 0),
            'boss-menace': !!state.battle?.telegraph,
            clinique: state.node === 'village.clinic',
            // Écran de capture à la source (E1312, 24/11) : le cristal de la source y est à l'écran.
            source: state.node === 'forest.spring' && !state.battle,
            // P16 (26/11) : salle des leviers, salle de la clé.
            leviers: state.node === 'temple.switches' && !state.battle,
            coffre: state.node === 'temple.key' && state.inventory.root_key === 1,
            // Parvis du temple (façade peinte, décision David 26/11, bouton).
            parvis: state.node === 'temple.parvis' && !state.battle
        };
        expect(reached[etape]).toBe(true);
    });
});
