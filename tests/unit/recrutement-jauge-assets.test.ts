import { expect, it } from 'vitest';
import table from '../../assets/source/e04-recrutement.decoupe.json';

it('[recrutement] découpe la piste et le remplissage à l’intérieur du cadre', () => {
    const [largeur, hauteur, gauche, haut] = table.elements.find(e => e.id === 'jauge')!.boite as [number, number, number, number];
    for (const id of ['jauge-remplissage', 'jauge-piste']) {
        const cadre = table.elements.find(e => e.id === id);
        expect(cadre, id).toBeDefined();
        const [w, h, x, y] = cadre!.boite as [number, number, number, number];
        expect(w).toBeGreaterThan(0);
        expect(h).toBeGreaterThan(0);
        expect(x).toBeGreaterThanOrEqual(gauche + 3);
        expect(y).toBeGreaterThanOrEqual(haut + 2);
        expect(x + w).toBeLessThanOrEqual(gauche + largeur - 3);
        expect(y + h).toBeLessThanOrEqual(haut + hauteur - 2);
    }
});
