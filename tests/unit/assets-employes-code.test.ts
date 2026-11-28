import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import provenance from '../../assets/provenance.json';

const tables = readdirSync('assets/manifests').filter(f => /^v2-/.test(f)).map(f => f.replace(/\.json$/, ''));
const village = provenance.assets.filter(a => a.origine === 'village en tuiles');

it.each(tables.filter(t => t !== 'v2-place-sol'))('les images employées du village conservent la provenance de %s', table => {
    expect(village.some(a => a.planche === `${table}.png` && a.atlas.startsWith('public/assets/cartes/'))).toBe(true);
});

it('le tonneau, le chaudron et le pot viennent de la planche des objets', () => {
    for (const id of ['tonneau', 'chaudron', 'pot']) {
        expect(village).toContainEqual(expect.objectContaining({ id, planche: 'e03-objets.png' }));
    }
});
