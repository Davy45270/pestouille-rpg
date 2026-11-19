import { describe, expect, it } from 'vitest';
import { data } from '../../apps/web/content';
import { narrate } from '../../apps/web/narrate';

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
