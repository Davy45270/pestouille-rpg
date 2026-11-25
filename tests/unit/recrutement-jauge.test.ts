import { describe, expect, it } from 'vitest';
import { chanceRecrutement, recruitChance, sootheChance } from '@pestouille/engine';
import { unit } from './helpers';

// La jauge de la fenêtre de recrutement montre la chance que le moteur appliquera (relecture adverse du 25/11 : elle
// affichait la formule d'Apaiser de la tranche slice-1.1, alors que la campagne publique v1.0 dépend aussi de la cible
// et du recruteur).
describe('chance affichée par la jauge de recrutement', () => {
    const cible = (hp: number, level = 5) => unit('mossling', 'enemy', { hp, level, recruitable: true, affinity: 10, s: { hp: 100 } });
    it('campagne v1.0 : la formule de recrutement, avec le recruteur et les PV manquants', () => {
        const recruteur = unit('pestouille', 'player', { level: 5 });
        expect(chanceRecrutement('v1.0', recruteur, cible(30))).toBe(recruitChance(recruteur, cible(30), 0));
        expect(chanceRecrutement('v1.0', recruteur, cible(10))).toBeGreaterThan(chanceRecrutement('v1.0', recruteur, cible(90)));
        const novice = unit('pestouille', 'player', { level: 1 });
        expect(chanceRecrutement('v1.0', novice, cible(30, 9))).toBeLessThan(chanceRecrutement('v1.0', recruteur, cible(30, 9)));
    });
    it('tranche slice-1.1 : la formule d’Apaiser', () => {
        const recruteur = unit('pestouille', 'player', { level: 5 });
        expect(chanceRecrutement('slice-1.1', recruteur, cible(30))).toBe(sootheChance(cible(30)));
    });
});
