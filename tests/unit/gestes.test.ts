import { expect, it } from 'vitest';
import { directionDominante, lireGeste } from '../../apps/web/gestes';

it('reconnaît les directions dominantes', () => {
    expect(directionDominante(-24, 10)).toBe('left');
    expect(directionDominante(0, 2)).toBe('down');
    expect(directionDominante(7, -24)).toBe('up');
    expect(directionDominante(24, 0)).toBe('right');
    expect(directionDominante(0, 0)).toBeUndefined();
});

it('franchit le seuil à 24 px et ne redevient pas un toucher', () => {
    const depart = { x: 20, y: 20 };
    expect(lireGeste(depart, { x: 43, y: 20 }, false)).toEqual({ glisse: false, direction: undefined });
    expect(lireGeste(depart, { x: 44, y: 20 }, false)).toEqual({ glisse: true, direction: 'right' });
    expect(lireGeste(depart, depart, true)).toEqual({ glisse: true, direction: undefined });
});
