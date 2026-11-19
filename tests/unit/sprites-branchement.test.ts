import { describe, expect, it } from 'vitest';
import { commands, menuArt, texture } from '@pestouille/renderer-phaser/sprites';

// Les icônes découpées de la planche des menus et de celle des commandes de combat sont celles que l'interface affiche :
// `menuArt` alimente les boutons de `#menus`, `commands` les commandes de combat (ui.ts, `button`).
describe('icônes des menus et des commandes branchées sur les atlas fusionnés', () => {
    it('le menu Objets affiche sprite-menu-objets (atlas e03-menu)', () => {
        expect(menuArt.inventaire).toBe('menu-objets');
        const { key, frame } = texture(menuArt.inventaire);
        expect([key, frame]).toEqual(['e03-menu', 'sprite-menu-objets']);
    });
    it('la commande Compétence du combat affiche sprite-commande-competence (atlas e04-icones)', () => {
        expect(commands.skills).toContain('commande-competence');
        expect(commands.skills).not.toContain('competence-souffle');
        const { key, frame } = texture('commande-competence');
        expect([key, frame]).toEqual(['e04-icones', 'sprite-commande-competence']);
    });
});
