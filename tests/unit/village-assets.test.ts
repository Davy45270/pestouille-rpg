import manifeste from '../../assets/manifests/cartes/personnages-village.json';
import { expect, it } from 'vitest';
import { provenance } from './provenance';
import carte from '../../content/tiled/village.json';
import { readTiledMap } from '../../packages/content/src/tiled-map';
import { cadresAnimation, cadresVillage } from '../../packages/renderer-phaser/src/cadres-animation';

const { layers: [, relief, reperes, pieds, decors] } = readTiledMap(carte);
const libre = (x: number, y: number) => relief.data[y * carte.width + x] === 0;
const visibles = (key: string, name: string) => cadresAnimation({
    active: true, texture: { key }, frame: { name },
    anims: { isPlaying: false, isPaused: false, currentAnim: null }
}, [], true);

it('le pavage rond déborde autour du bassin au niveau du sol et laisse libre le passage devant', () => {
    const fontaine = decors!.objects.find(o => o.name === 'fontaine')!;
    const dalle = decors!.objects.find(o => o.name === 'dalle-ronde')!;
    expect(dalle).toBeDefined();
    expect(dalle.x + dalle.width / 2).toBe(fontaine.x + fontaine.width / 2);
    expect(dalle.width).toBeGreaterThan(fontaine.width);
    expect(dalle.y).toBeGreaterThan(fontaine.y);
    expect(dalle.properties).toContainEqual(expect.objectContaining({ name: 'plan', value: 'sol' }));
    expect(pieds!.objects.some(o => o.name === dalle.name)).toBe(false);
    for (let x = fontaine.x; x < fontaine.x + fontaine.width; x += 16) {
        expect(libre(x / 16, fontaine.y / 16)).toBe(true);
    }
});

it.each(['medecin-zebre', 'paysan-zebre'])('%s se tient à découvert sur une case libre', nom => {
    const pnj = reperes.objects.find(o => o.name === nom)!;
    expect(libre(pnj.x / 16, pnj.y / 16)).toBe(true);
    expect(reperes.objects.filter(o => o.x === pnj.x && o.y === pnj.y)).toHaveLength(1);
    const arbresDevant = decors!.objects.filter(o => o.name === 'arbre' && o.y > pnj.y + 14
        && o.y - o.height < pnj.y + 14 && o.x < pnj.x + 16 && o.x + o.width > pnj.x);
    expect(arbresDevant).toEqual([]);
});

it('chaque décor placé renvoie au cadre dont il est découpé', () => {
    for (const nom of new Set(decors!.objects.map(o => o.name))) {
        const source = provenance.assets.find(a => a.atlas === `public/assets/cartes/village/${nom}.png`)!;
        if (nom === 'buisson') {
            // Le recadrage du houppier ne suffit pas à prouver la présence d’un arbre entier.
            expect(visibles('village/buisson', '__BASE')).toEqual([]);
            continue;
        }
        expect(visibles(`village/${nom}`, '__BASE'), nom).toContain(`${source.planche.slice(0, -4)}/sprite-${nom}`);
    }
});

it('chaque image de personnage réduite conserve son nom local et son cadre source exact', () => {
    expect([...cadresVillage].sort()).toEqual([...manifeste.cadres].sort());
    for (const a of provenance.assets.filter(a => a.atlas === 'public/assets/cartes/personnages-village.png' && a.cadre_source)) {
        expect(visibles('personnages-village', a.id)).toEqual([`personnages-village/${a.id}`, a.cadre_source]);
    }
    expect(visibles('personnages-village', 'sprite-inconnu')).toEqual(['personnages-village/sprite-inconnu']);
    expect(visibles('village/inconnu', '__BASE')).toEqual([]);
});
