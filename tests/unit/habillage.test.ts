import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { battleFormation, coverZoom, HEIGHT, WIDTH } from '@pestouille/renderer-phaser/layout';

const css = readFileSync('apps/web/style.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
const formats = [[390, 844], [360, 740], [1280, 800]] as const;
const regles = (selecteur: string): string[] => [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)]
    .filter(([, nom]) => nom?.trim() === selecteur)
    .map(([, , contenu]) => contenu!);
const valeur = (regle: string, propriete: string): string => {
    const declaration = regle.match(new RegExp(`(?:^|[;\\s])${propriete}:\\s*([^;]+);`));
    if (!declaration) throw new Error(`Propriété absente : ${propriete}`);
    return declaration[1]!.trim();
};
const hauteurScene = (w: number, h: number, combat = false): number => {
    const bureau = w >= 800;
    const regle = regles(combat ? '#panneau[data-ecran="combat"]' : '#panneau')[bureau ? 1 : 0]!;
    return (h - (bureau ? 16 : 8)) * parseFloat(valeur(regle, 'grid-template-rows')) / 100;
};

it('sur téléphone la scène dépasse 60 %, englobe le HUD et rejoint les commandes en bas', () => {
    for (const [w, h] of formats.filter(([largeur]) => largeur < 800)) {
        expect(hauteurScene(w, h)).toBeGreaterThanOrEqual(h * .6);
        expect(hauteurScene(w, h, true)).toBeGreaterThanOrEqual(h * .6);
    }
    expect(html).toMatch(/class="scene-habillee">\s*<div id="scene"[^\n]+\n\s*<ul id="combattants"[^\n]+\n\s*<div id="hud"[^\n]+\n\s*<section id="fiche"[^\n]+\n\s*<\/div>\s*<div id="actions"/);
    expect(valeur(regles('#scene')[0]!, 'inset')).toBe('0');
    expect(valeur(regles('#actions > :first-child')[0]!, 'margin-block-start')).toBe('auto');
    expect(valeur(regles('#panneau')[0]!, 'grid-template-rows')).toMatch(/minmax\(0, 1fr\) auto$/);
});

it('le dialogue couvre le bas de la scène aux trois formats, avec le portrait à gauche et la parole à droite', () => {
    const fiche = regles('#panneau #fiche[data-ecran="dialogue"]')[0]!;
    expect(valeur(fiche, 'align-self')).toBe('end');
    expect(valeur(fiche, 'width')).toBe('100%');
    expect(valeur(fiche, 'grid-row')).toBe('2 / -1');
    const [pourcentage, plafond] = valeur(regles('.dialogue')[0]!, 'grid-template-columns').match(/\d+/g)!.map(Number);
    expect(css).toMatch(/\.dialogue > \[role="img"\], \.dialogue > img\s*\{[^}]+grid-column: 1;/);
    expect(valeur(regles('.paroles')[0]!, 'grid-column')).toBe('2');
    for (const [w] of formats) {
        const largeur = w - (w < 800 ? 32 : 48);
        const portrait = Math.min(largeur * pourcentage! / 100, plafond!);
        expect(portrait).toBeGreaterThanOrEqual(95);
        expect(largeur - portrait - 4).toBeGreaterThan(portrait * 2);
    }
});

it('inventaire, recrutement et victoire sont centrés et occupent au moins 70 % ou 50 % de la largeur', () => {
    const modale = regles('#panneau #fiche[data-modale]')[0]!;
    expect(valeur(modale, 'position')).toBe('fixed');
    expect(valeur(modale, 'inset')).toBe('50% auto auto 50%');
    expect(valeur(modale, 'transform')).toBe('translate(-50%, -50%)');
    const [part, maximum] = valeur(modale, 'width').match(/\d+/g)!.map(Number);
    for (const [w] of formats) expect(Math.min(w * part! / 100, maximum!) / w).toBeGreaterThanOrEqual(w < 800 ? .70 : .50);
});

it('en combat les quatre sprites des héros sont au moins doublés et leurs cadres restent disjoints', () => {
    expect(valeur(regles('[data-ecran="combat"] #hud')[0]!, 'grid-template-columns')).toContain('repeat(4,');
    for (const [w, h] of formats) {
        const width = w - (w < 800 ? 8 : 16), height = hauteurScene(w, h, true);
        const insets = { top: 64, bottom: w < 800 ? 152 : 108 };
        const formation = battleFormation(width, height, insets);
        const oldSize = Math.min(98 * coverZoom(width, height, WIDTH, HEIGHT), width * .20);
        const oldEnemy = Math.min(115 * coverZoom(width, height, WIDTH, HEIGHT), width * .20);
        expect(formation.enemy(0, false, 2).size).toBeGreaterThanOrEqual(2 * oldEnemy);
        const heroes = Array.from({ length: 4 }, (_, index) => formation.hero(index));
        for (const [i, box] of heroes.entries()) {
            expect(box.size).toBeGreaterThanOrEqual(2 * oldSize);
            expect(box.bottom - box.size).toBeGreaterThan(insets.top);
            expect(box.bottom).toBeLessThan(height - insets.bottom);
            expect(box.x - box.size / 2).toBeGreaterThanOrEqual(0);
            expect(box.x + box.size / 2).toBeLessThanOrEqual(width);
            for (const other of heroes.slice(i + 1)) {
                expect(Math.abs(box.x - other.x) >= box.size || Math.abs(box.bottom - other.bottom) >= box.size).toBe(true);
            }
        }
    }
});

const luminance = (hex: string): number => {
    const rgb = hex === 'white' ? ['ff', 'ff', 'ff'] : hex.match(/[0-9a-f]{2}/g)!;
    const coefficients = [.2126, .7152, .0722];
    return rgb.reduce((somme, canal, i) => {
        const s = parseInt(canal, 16) / 255;
        return somme + coefficients[i]! * (s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4);
    }, 0);
};

it('les plaques opaques des textes actifs assurent au moins 4,5:1 dans les deux modes de contraste', () => {
    const racine = regles(':root')[0]!;
    const renforce = regles(':root[data-contraste="true"]')[0]!;
    for (const mode of [racine, renforce + racine]) {
        const couleur = (v: string) => valeur(mode, `--${v}`);
        for (const [texte, fond] of [
            [couleur('encre'), couleur('panneau')], [couleur('encre'), couleur('fond')],
            [couleur('sur-or'), couleur('or')], [couleur('sur-or'), couleur('parchemin')],
            [couleur('or'), couleur('fond')], [couleur('or'), couleur('panneau')],
            ['white', couleur('fond')], ['white', valeur(regles('.nom-interlocuteur')[0]!, 'background')],
            ...['oui', 'non'].map(reponse => ['white', valeur(regles(`#fiche button[data-recruter="${reponse}"]`)[0]!, '--couleur-reponse')])
        ]) {
            const a = luminance(texte!), b = luminance(fond!);
            expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), `${texte} / ${fond}`).toBeGreaterThanOrEqual(4.5);
        }
    }
});
