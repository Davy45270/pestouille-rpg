import { describe, expect, it } from 'vitest';
import { defaults, directionPour, lireOptions, remapper, sauverOptions, type Options } from '../../apps/web/options';
import { commands, menuArt } from '@pestouille/renderer-phaser/sprites';

function persisted(patch: Partial<Options>): Options {
    let raw: string | null = null;
    const store = { setItem: (_key: string, value: string) => { raw = value; }, getItem: () => raw };
    sauverOptions(store, { ...defaults, ...patch });
    return lireOptions(store);
}

describe('options web', () => {
    it('[E087] la taille du texte est persistée et bornée', () => {
        expect(persisted({ taille: 22 }).taille).toBe(22);
        expect(persisted({ taille: 10 }).taille).toBe(16);
    });
    it('[E088] le choix de réduction des animations prime sur la préférence système', () => {
        expect(lireOptions({ getItem: () => null }, true).mouvementReduit).toBe(true);
        expect(lireOptions({ getItem: () => '{"mouvementReduit":false}' }, true).mouvementReduit).toBe(false);
        expect(persisted({ mouvementReduit: true }).mouvementReduit).toBe(true);
    });
    it('[E089] le contraste renforcé est persisté', () => { expect(persisted({ contraste: true }).contraste).toBe(true); });
    it('[E090] les menus et commandes ont des pictogrammes distincts par leur forme', () => {
        const menu = Object.values(menuArt);
        const battle = Object.values(commands).map(art => art.at(-1));
        expect(new Set(menu).size).toBe(menu.length);
        expect(new Set(battle).size).toBe(battle.length);
    });
    it('[E091] la vitesse du journal est persistée et validée', () => {
        expect(persisted({ messages: 750 }).messages).toBe(750);
        expect(persisted({ messages: -1 }).messages).toBe(0);
    });
    it('[E092] le remappage est persisté, échange les doublons et conserve la touche Tab', () => {
        const next = remapper(defaults, 'up', 'ArrowDown');
        const options = persisted({ touches: next.touches });
        expect(directionPour(options, 'ArrowDown')).toBe('up');
        expect(directionPour(options, 'ArrowUp')).toBe('down');
        expect(remapper(options, 'left', 'Tab')).toBe(options);
    });
});
