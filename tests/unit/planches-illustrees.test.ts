import { afterEach, expect, it, vi } from 'vitest';
import { iconesEquipement, iconesObjets, portraitsMetiers } from '@pestouille/renderer-phaser/sprites';
import { planche } from '../../apps/web/ui';

class ElementTemoin {
    readonly children: ElementTemoin[] = [];
    readonly dataset = {};
    readonly style = {};
    readonly setAttribute = vi.fn();
    textContent = '';
    append(...enfants: ElementTemoin[]) { this.children.push(...enfants); }
}

afterEach(() => vi.unstubAllGlobals());

it('affiche les noms français des illustrations dans les trois planches', () => {
    vi.stubGlobal('HTMLImageElement', vi.fn());
    vi.stubGlobal('document', { createElement: () => new ElementTemoin() });
    const libelles = (cadres: Parameters<typeof planche>[1]) => {
        const liste = planche('Illustrations', cadres).children[1]!;
        return Array.from(liste.children, ligne => ligne.children[1]!.textContent);
    };
    expect.soft(libelles(iconesEquipement)).toEqual([
        'Épée', 'Bouclier', 'Armure', 'Anneau', 'Bottes', 'Anneau argent'
    ]);
    expect.soft(libelles(iconesObjets)).toEqual([
        'Potion rouge', 'Potion bleue', 'Livre', 'Grimoire', 'Plume', 'Éclat givre', 'Graine pétard'
    ]);
    expect.soft(libelles(Object.values(portraitsMetiers))).toEqual([
        'Gardien', 'Mage', 'Éclaireur', 'Dragon', 'Guérisseur', 'Artisan', 'Alchimiste', 'Barde'
    ]);
});
