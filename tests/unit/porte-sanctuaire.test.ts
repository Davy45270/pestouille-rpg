import { newGame, step } from '@pestouille/engine';
import { expect, it } from 'vitest';
import { data, playSlice } from './slice-bot';

const porte = { type: 'move', to: 'forest.temple_gate' } as const;
const graine = 'graine-1';
const refus = "La porte ne s'ouvre qu'à un groupe de quatre.";
const ouverture = "les racines s'écartent assez pour laisser passer le groupe.";

// Le groupe complet entend l’ouverture de la porte et peut entrer dans le temple.
it('le sanctuaire ouvre la porte au groupe complet', () => {
    const { actions } = playSlice(graine);
    const trajet = actions.findIndex(action => action.type === 'move' && action.to === porte.to);
    expect(trajet).toBeGreaterThanOrEqual(0);
    const camp = actions.slice(0, trajet).reduce(
        (state, action) => step(state, data, action).state, newGame(data, graine)
    );
    expect(camp.party).toHaveLength(4);
    expect(camp.flags).toContain('party_four');
    const arrivee = step(camp, data, porte);
    expect(arrivee.state.node).toBe(porte.to);
    const parvis = step(arrivee.state, data, { type: 'move', to: 'temple.parvis' });
    expect(parvis.state.node).toBe('temple.parvis');
    expect(step(parvis.state, data, { type: 'move', to: 'temple.hall' }).state.node).toBe('temple.hall');
    expect(arrivee.lines).toEqual(expect.arrayContaining([expect.stringContaining(ouverture)]));
    expect(arrivee.lines).not.toContain(refus);
});

// Pestouille seul entend le refus et apprend quels compagnons lui manquent.
it('le sanctuaire nomme les compagnons manquants quand Pestouille arrive seul', () => {
    const camp = { ...newGame(data, graine), node: 'forest.camp' };
    expect(camp.party.map(membre => membre.id)).toEqual(['pestouille']);
    const arrivee = step(camp, data, porte);
    expect(arrivee.state.node).toBe(porte.to);
    expect(arrivee.lines).toContain(refus);
    expect.soft(arrivee.lines).not.toEqual(expect.arrayContaining([expect.stringContaining(ouverture)]));
    expect(arrivee.lines.some(ligne => ['Lila', 'Borin', 'Nox'].every(nom => ligne.includes(nom)))).toBe(true);
});
