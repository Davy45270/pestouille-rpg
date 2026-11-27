import { expect, it } from 'vitest';
import provenance from '../../assets/provenance.json';
import { HERBE_VILLAGE } from '../../packages/renderer-phaser/src/sol';

it('utilise la couleur consignée pour l’aplat d’herbe du village', () => {
    const herbe = provenance.textures_generees.find(texture => texture.id === 'village-herbe');
    expect(herbe?.couleur).toBe(`#${HERBE_VILLAGE.toString(16).padStart(6, '0')}`);
});
