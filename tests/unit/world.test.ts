import { toWorld, validateContent } from '@pestouille/content';
import { describe, expect, it } from 'vitest';
import { canEnter, evaluateQuest, reachable, reduceWorld, respawnAfterDefeat, solve, startQuest, transitionWorld, validateWorld, type WorldGraph } from '@pestouille/engine';
import data from '../../content/world/first_flame.json';

const g = toWorld(data);

describe('graphe de la première flamme', () => {
    it('[E082][E364][E414] T11 temple avant le groupe complet : porte fermée', () => {
        expect(canEnter(g, 'temple.hall', [])).toBe(false);
        expect(reachable(g, g.start, [])).not.toContain('temple.hall');
        expect(reachable(g, g.start, [])).toContain('forest.temple_gate');
    });
    it('T12 clé obtenue : antichambre accessible', () => {
        expect(reachable(g, g.start, ['party_four'])).not.toContain('temple.antechamber');
        expect(reachable(g, g.start, ['party_four', 'blocks_solved', 'switches_solved', 'fresque_solved', 'root_key'])).toContain('temple.antechamber');
    });
    it('T13 et T24 : le solveur atteint le boss, aucune salle critique inaccessible', () => {
        const s = solve(g, g.start);
        expect(s.reached).toContain('temple.boss');
        expect(s.flags.sort()).toEqual(['blocks_solved', 'fresque_solved', 'party_four', 'root_key', 'switches_solved']);
        expect(validateWorld(g)).toEqual([]);
    });
    it('graphe piégé : clé introuvable, nœud inconnu', () => {
        const trapped: WorldGraph = { ...g, grants: { 'village.place': 'party_four' } };
        expect(validateWorld(trapped)).toEqual(expect.arrayContaining([
            'porte sans source : temple.antechamber exige root_key', 'nœud non atteint : temple.antechamber', 'nœud non atteint : temple.boss']));
        const unknown: WorldGraph = { ...g, transitions: [...g.transitions, ['temple.boss', 'nowhere.room']] };
        expect(validateWorld(unknown)).toContain('nœud inconnu : nowhere.room');
    });
    it('[E384][E502][E343] T14 défaite : retour au dernier checkpoint visité', () => {
        expect(respawnAfterDefeat(g, ['village.place', 'village.forest_gate', 'forest.entry', 'forest.camp', 'forest.temple_gate'])).toBe('forest.camp');
        expect(respawnAfterDefeat(g, [])).toBe('village.place');
    });
});

it('le temple suit ses transitions : pas de raccourci vers le boss sans la clé', () => {
    expect(reachable(g, g.start, ['party_four'])).not.toContain('temple.boss');
    const beforeKey = ['party_four', 'blocks_solved', 'switches_solved', 'fresque_solved'];
    expect(reachable(g, g.start, beforeKey)).toContain('temple.key');
    expect(reachable(g, g.start, beforeKey)).not.toContain('temple.boss');
});

it('énigmes du temple : interrupteurs fermés avant les blocs, clé fermée avant les interrupteurs', () => {
    expect(reachable(g, g.start, ['party_four'])).toContain('temple.blocks');
    expect(reachable(g, g.start, ['party_four'])).not.toContain('temple.switches');
    expect(reachable(g, g.start, ['party_four', 'blocks_solved'])).not.toContain('temple.key');
});

it('[E212][E502][E115][E152][E337] transition publique applique les portes et retourne les événements', () => {
    const before = { node: 'temple.parvis', flags: [] };
    expect(transitionWorld(before, g, 'temple.hall')).toMatchObject({ ok: false, error: { code: 'blocked_exit' } });
    expect(reduceWorld(before, g, { type: 'move', to: 'temple.hall' })).toMatchObject({ state: before, events: [] });
    const prepared = { ...before, flags: ['party_four'] };
    expect(reduceWorld(prepared, g, { type: 'move', to: 'temple.hall' })).toMatchObject({
        state: { node: 'temple.hall', flags: ['party_four'] },
        events: [{ type: 'world_transition', payload: { from: 'temple.parvis', to: 'temple.hall' } }]
    });
    expect(prepared).toEqual({ node: 'temple.parvis', flags: ['party_four'] });
    expect(evaluateQuest(startQuest({ id: 'opening', steps: ['enter'], rewards: { xp: 1, items: [] } }),
        { id: 'opening', steps: ['enter'], rewards: { xp: 1, items: [] } }, { eventId: 'move', stepId: 'enter' }))
        .toMatchObject({ quest: { status: 'completed' }, rewards: { xp: 1 } });
    expect(validateContent({ creatures: [], skills: [], items: [], jobs: [], encounters: [], quests: [], bosses: [] }).ok).toBe(true);
});

it('[E410][E411][E412][E413][E416][E503][E504] le graphe utilisé conserve les liaisons et checkpoints de la source', async () => {
    const { default: source } = await import('../../content/world/world_graph.json');
    expect(g.regions).toEqual(source.regions);
    expect(g.transitions).toEqual([
        // Parvis du temple entre la forêt et le hall (décision David 26/11, bouton).
        ['village.forest_gate', 'forest.entry'], ['forest.temple_gate', 'temple.parvis'], ['temple.parvis', 'temple.hall'],
        ['temple.hall', 'temple.blocks'], ['temple.blocks', 'temple.switches'], ['temple.switches', 'temple.key'],
        ['temple.key', 'temple.antechamber'], ['temple.antechamber', 'temple.boss']
    ]);
    expect(g.transitions).toEqual(source.transitions);
    expect(g.gates).toEqual(expect.arrayContaining(source.gates));
    expect(g.checkpoints).toEqual(['village.place', 'forest.camp', 'temple.antechamber']);
    expect(g.checkpoints).toEqual(source.checkpoints);
});
