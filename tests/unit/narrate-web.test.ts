import { newBlocks, pushMove } from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import { data } from '../../apps/web/content';
import { annonceBlocs, narrate } from '../../apps/web/narrate';

describe('journal de combat', () => {
    it('raconte l’apaisement émis par le moteur (« soothed »)', () => {
        const nom = data.names.mossling;
        expect(nom).toBeDefined();
        expect(narrate([
            { type: 'soothed', actorId: 'pestouille', targetId: 'mossling-1' },
            { type: 'recruited', actorId: 'pestouille', targetId: 'mossling-1' }
        ], data)).toEqual([`${nom} est apaisé.`, `${nom} rejoint la réserve.`]);
    });
    it('nomme le boss d’un changement de phase sans actorId', () => {
        const [ligne] = narrate([{ type: 'boss_phase', targetId: data.boss.unit.id, reason: '2' }], data);
        expect(ligne).toBe(`${data.boss.name} change de forme (phase 2) !`);
        const [seul] = narrate([{ type: 'boss_phase', reason: '3' }], data);
        expect(seul).toBe(`${data.boss.name} change de forme (phase 3) !`);
    });
});

it('décrit la salle, les pas, les poussées réussies ou bloquées et la résolution', () => {
    const debut = newBlocks();
    expect(annonceBlocs(debut)).toContain('Bloc colonne 2, ligne 2. Dalle colonne 3, ligne 3.');
    const pas = pushMove(debut, 'down');
    expect(annonceBlocs(pas, debut, 'down')).toContain('Vous êtes colonne 1, ligne 2');
    const pousse = pushMove(pas, 'right');
    expect(annonceBlocs(pousse, pas, 'right')).toContain('Bloc poussé à droite. Bloc colonne 3, ligne 2');
    const mur = pushMove(pousse, 'right');
    expect(annonceBlocs(pushMove(mur, 'right'), mur, 'right')).toContain('bloqué');
    const haut = pushMove(pushMove(pousse, 'up'), 'right');
    expect(annonceBlocs(pushMove(haut, 'down'), haut, 'down')).toContain('Dalle activée');
});
