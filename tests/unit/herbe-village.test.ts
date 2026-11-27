import { expect, it } from 'vitest';
import provenance from '../../assets/provenance.json';
import { GRAINE_HERBE_VILLAGE, HERBE_VILLAGE, pixelsHerbeVillage, TAILLE_HERBE_VILLAGE } from '../../packages/renderer-phaser/src/sol';

const cote = TAILLE_HERBE_VILLAGE;
const pixels = pixelsHerbeVillage(cote, cote);
const luminances = Float64Array.from({ length: cote * cote }, (_, i) =>
    .299 * pixels[i * 4]! + .587 * pixels[i * 4 + 1]! + .114 * pixels[i * 4 + 2]!);
const lum = (x: number, y: number) => luminances[y * cote + x]!;

function energieGradient(echelle: number): number {
    const taille = cote * echelle;
    const voisinProche = (x: number, y: number) => lum(Math.floor(x / echelle), Math.floor(y / echelle));
    let somme = 0, voisins = 0;
    for (let y = 0; y < taille; y++) {
        for (let x = 0; x < taille; x++) {
            const centre = voisinProche(x, y);
            if (x + 1 < taille) {
                somme += Math.abs(voisinProche(x + 1, y) - centre);
                voisins++;
            }
            if (y + 1 < taille) {
                somme += Math.abs(voisinProche(x, y + 1) - centre);
                voisins++;
            }
        }
    }
    return somme / voisins;
}

it('utilise la palette et les paramètres consignés pour l’herbe du village', () => {
    const herbe = provenance.textures_generees.find(texture => texture.id === 'village-herbe');
    const hex = (rgb: readonly number[]) => '#' + rgb.map(canal => canal.toString(16).padStart(2, '0')).join('');
    expect(herbe?.palette).toEqual({
        ombre: { couleur: hex(HERBE_VILLAGE.ombre), centile: 10 },
        base: { couleur: hex(HERBE_VILLAGE.base), centile: 30 },
        lumiere: { couleur: hex(HERBE_VILLAGE.lumiere), centile: 50 }
    });
    expect(herbe?.taille).toEqual([cote, cote]);
    expect(herbe?.graine).toBe('0x' + GRAINE_HERBE_VILLAGE.toString(16));
});

it('génère une texture déterministe, opaque et centrée sur le vert de base', () => {
    expect(pixels).toEqual(pixelsHerbeVillage(cote, cote));
    const { ombre, base, lumiere } = HERBE_VILLAGE;
    const moyennes = base.map((_, canal) => {
        let min = 255, max = 0, somme = 0;
        for (let i = canal; i < pixels.length; i += 4) {
            const valeur = pixels[i]!;
            min = Math.min(min, valeur);
            max = Math.max(max, valeur);
            somme += valeur;
        }
        expect(min).toBeGreaterThanOrEqual(ombre[canal]!);
        expect(max).toBeLessThanOrEqual(lumiere[canal]!);
        return somme / (cote * cote);
    });
    expect(pixels.every((valeur, i) => i % 4 !== 3 || valeur === 255)).toBe(true);
    for (const [canal, moyenne] of moyennes.entries()) {
        expect(Math.abs(moyenne - base[canal]!)).toBeLessThanOrEqual(12);
    }
    console.info('Couleur moyenne RVB', moyennes.map(moyenne => moyenne.toFixed(2)).join(', '));
});

it('conserve un grain discret aux échelles 1 et 2 au plus proche voisin', () => {
    for (const echelle of [1, 2]) {
        const energie = energieGradient(echelle);
        expect(energie).toBeGreaterThanOrEqual(2);
        expect(energie).toBeLessThanOrEqual(8);
        console.info(`Énergie du gradient à l’échelle ${echelle} = ${energie.toFixed(2)}`);
    }
});

it('raccorde chaque paire de bords avec la même intensité que le reste du grain', () => {
    let horizontal = 0, vertical = 0;
    for (let i = 0; i < cote; i++) {
        horizontal += Math.abs(lum(0, i) - lum(cote - 1, i));
        vertical += Math.abs(lum(i, 0) - lum(i, cote - 1));
    }
    const limite = 1.5 * energieGradient(1);
    expect(horizontal / cote).toBeLessThanOrEqual(limite);
    expect(vertical / cote).toBeLessThanOrEqual(limite);
});

it('ne présente pas de pic d’autocorrélation à 64 pixels', () => {
    const moyenne = luminances.reduce((somme, valeur) => somme + valeur, 0) / luminances.length;
    let variance = 0, horizontal = 0, vertical = 0;
    for (let y = 0; y < cote; y++) {
        for (let x = 0; x < cote; x++) {
            const centre = lum(x, y) - moyenne;
            variance += centre ** 2;
            horizontal += centre * (lum((x + 64) % cote, y) - moyenne);
            vertical += centre * (lum(x, (y + 64) % cote) - moyenne);
        }
    }
    expect(Math.abs(horizontal / variance)).toBeLessThan(.2);
    expect(Math.abs(vertical / variance)).toBeLessThan(.2);
});
