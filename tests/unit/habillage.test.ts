import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { battleFormation, explorationFormation, explorationZoom, HEIGHT, WIDTH, WORLD_HERO_SIZE } from '@pestouille/renderer-phaser/layout';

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
const largeurScene = (w: number): number => w - (w < 800 ? 8 : 16);
const hauteurScene = (w: number, h: number): number => {
    const tailleTexte = parseFloat(valeur(regles(':root')[0]!, '--taille-texte'));
    const gap = parseFloat(valeur(regles('#panneau')[0]!, 'gap'));
    const maxActions = valeur(regles('#actions')[0]!, 'max-height');
    const actions = /^calc\(([\d.]+)dvh - max\(([\d.]+)px,\s*([\d.]+)rem\) - ([\d.]+)px\)$/.exec(maxActions);
    if (!actions) throw new Error(`Hauteur maximale des actions non prise en charge (${maxActions})`);
    const [, part, reservePx, reserveRem, reserveCadre] = actions.map(Number);
    const regleJournal = regles('#journal')[0]!;
    const maxJournal = valeur(regleJournal, 'max-height');
    const limites = /^max\(([\d.]+)px,\s*([\d.]+)em\)$/.exec(maxJournal);
    if (!limites) throw new Error(`Hauteur maximale du journal non prise en charge (${maxJournal})`);
    const journal = Math.max(parseFloat(valeur(regleJournal, 'min-height')), Number(limites[1]), Number(limites[2]) * tailleTexte);
    const plafondActions = h * part! / 100 - Math.max(reservePx!, reserveRem! * tailleTexte) - reserveCadre!;
    // Borne basse lorsque les deux rangées sous la scène atteignent leur hauteur maximale.
    return h - (w < 800 ? 8 : 16) - 2 * gap - journal - plafondActions;
};

it.each(formats)('en %i × %i la scène englobe les fiches et reste à 16 px des commandes avec au moins 60 pour cent de hauteur', (w, h) => {
    expect(hauteurScene(w, h)).toBeGreaterThanOrEqual(h * .60);
    expect(html).toMatch(/class="scene-habillee">\s*<div id="scene"[^\n]+\n\s*<ul id="combattants"[^\n]+\n\s*<div id="hud"[^\n]+\n\s*<section id="fiche"[^\n]+\n\s*<\/div>\s*<div id="actions"/);
    expect(valeur(regles('#scene')[0]!, 'inset')).toBe('0');
    expect(valeur(regles('#panneau')[0]!, 'grid-template-rows')).toBe('minmax(60dvh, 1fr) auto auto');
    const gap = parseFloat(valeur(regles('#panneau')[0]!, 'gap'));
    const paddingHud = parseFloat(valeur(regles('.scene-habillee')[w >= 800 ? 1 : 0]!, 'padding').split(' ').at(-1)!);
    expect(gap + paddingHud).toBeLessThanOrEqual(16);
});

it.each(formats)('en %i × %i les quatre héros du village sont sur une ligne dans la largeur cadrée', (w, h) => {
    const width = largeurScene(w);
    const map = { left: 0, width: WIDTH, height: HEIGHT };
    for (const point of [0, WIDTH / 2, WIDTH]) {
        const group = explorationFormation(point, 4, map);
        const zoom = Math.min(explorationZoom(width, hauteurScene(w, h), map), (width - 16) / group.width);
        const positions = Array.from({ length: 4 }, (_, i) => group.x(i));
        expect(group.width * zoom).toBeLessThanOrEqual(width - 16);
        expect(positions[0]! - WORLD_HERO_SIZE / 2).toBeGreaterThanOrEqual(map.left);
        expect(positions[3]! + WORLD_HERO_SIZE / 2).toBeLessThanOrEqual(map.width);
        for (const [i, x] of positions.slice(1).entries()) expect((x - positions[i]! - WORLD_HERO_SIZE) * zoom).toBeGreaterThan(0);
    }
});

it.each(formats)('en %i × %i le dialogue remplit le bas de scène et réserve au portrait à gauche au moins 35 pour cent de l’écran', w => {
    const fiche = regles('#panneau #fiche[data-ecran="dialogue"]')[0]!;
    expect(valeur(fiche, 'position')).toBe('absolute');
    expect(valeur(fiche, 'inset')).toBe('auto 0 0');
    expect(valeur(fiche, 'width')).toBe('100%');
    expect(valeur(regles('.dialogue > .portrait-dialogue')[0]!, 'grid-column')).toBe('1');
    expect(valeur(regles('.parchemin-dialogue')[0]!, 'grid-column')).toBe('2');
    const largeur = largeurScene(w);
    const padding = parseFloat(valeur(fiche, 'padding'));
    const bord = parseFloat(valeur(regles('#fiche')[0]!, 'border'));
    const colonnes = regles('.dialogue')[0]!;
    const portrait = (largeur - 2 * (padding + bord)) * parseFloat(valeur(colonnes, 'grid-template-columns')) / 100;
    expect(largeur / w).toBeGreaterThanOrEqual(.95);
    expect(portrait / w).toBeGreaterThanOrEqual(.35);
    expect(portrait / w).toBeLessThanOrEqual(.40);
    expect(largeur - portrait - 2 * (padding + bord) - parseFloat(valeur(colonnes, 'gap'))).toBeGreaterThan(200);
});

it('inventaire, recrutement et victoire sont centrés et occupent au moins 70 % ou 50 % de la largeur', () => {
    const modale = regles('#panneau #fiche[data-modale]')[0]!;
    expect(valeur(modale, 'position')).toBe('fixed');
    expect(valeur(modale, 'inset')).toBe('50% auto auto 50%');
    expect(valeur(modale, 'transform')).toBe('translate(-50%, -50%)');
    const [part, maximum] = valeur(modale, 'width').match(/\d+/g)!.map(Number);
    for (const [w] of formats) expect(Math.min(w * part! / 100, maximum!) / w).toBeGreaterThanOrEqual(w < 800 ? .70 : .50);
});

it.each(formats)('en %i × %i les cadres du combat remplissent leurs cases disjointes', (w, h) => {
    const width = largeurScene(w), height = hauteurScene(w, h);
    const mobile = w < 800;
    const insets = { top: 64, bottom: mobile ? 152 : 108 };
    const formation = battleFormation(width, height, insets);
    const heroes = Array.from({ length: 4 }, (_, i) => formation.hero(i));
    const disjoints = (a: typeof heroes[number], b: typeof heroes[number]): boolean =>
        Math.abs(a.x - b.x) >= (a.size + b.size) / 2 + 8 - 1e-6
        || Math.max(a.bottom - a.size - b.bottom, b.bottom - b.size - a.bottom) >= 8 - 1e-6;
    for (const [i, hero] of heroes.entries()) {
        expect(hero.size).toBeGreaterThan(width / (mobile ? 4 : 8) - 8);
        expect(hero.bottom).toBe(heroes[0]!.bottom);
        expect(hero.size).toBeCloseTo(Math.min(1.2 * (width / (mobile ? 4 : 8) - 8), (width - 24) / 4));
        expect(hero.bottom - hero.size).toBeGreaterThan(insets.top);
        expect(hero.bottom).toBeLessThan(height - insets.bottom);
        expect(hero.x - hero.size / 2).toBeGreaterThanOrEqual(0);
        expect(hero.x + hero.size / 2).toBeLessThanOrEqual(width);
        for (const other of heroes.slice(i + 1)) expect(disjoints(hero, other)).toBe(true);
        for (const boss of [false, true]) {
            const count = boss ? 1 : 2;
            for (let index = 0; index < count; index++) {
                const enemy = formation.enemy(index, boss, count);
                expect(enemy.bottom - enemy.size).toBeCloseTo(insets.top);
                expect(enemy.x - enemy.size / 2).toBeGreaterThanOrEqual(0);
                expect(enemy.x + enemy.size / 2).toBeLessThanOrEqual(width);
                expect(disjoints(hero, enemy)).toBe(true);
                expect(hero.bottom - hero.size - (enemy.bottom + 8)).toBeGreaterThanOrEqual(-1e-6);
            }
        }
    }
});

it('les commandes de combat sont encadrées en grille de trois colonnes sur deux lignes, près des fiches', () => {
    expect(valeur(regles('[data-ecran="combat"] #hud')[0]!, 'grid-template-columns')).toContain('repeat(4,');
    expect(valeur(regles('#actions .commandes-combat')[0]!, 'grid-template-columns')).toBe('repeat(3, minmax(0, 1fr))');
    expect(valeur(regles('#actions .commandes-principales')[0]!, 'grid-template-rows')).toBe('repeat(2, minmax(44px, auto))');
    const source = readFileSync('apps/web/ui.ts', 'utf8');
    const ui = source.slice(source.indexOf('private battle('));
    expect(source).toMatch(/a\.classList\.toggle\('panneau-bois', Boolean\(s\.battle\)\)/);
    expect(valeur(regles('#actions.panneau-bois, #fiche.panneau-bois')[0]!, 'border')).toBe('4px solid #9a5925');
    expect(ui.match(/'data-cmd': '(attack|skills|items|defend|soothe|flee)'/g)).toHaveLength(6);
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
            ['white', couleur('selection-combat')], [couleur('sur-or'), couleur('or')], [couleur('sur-or'), couleur('parchemin')],
            [couleur('or'), couleur('fond')], [couleur('or'), couleur('panneau')],
            ['white', couleur('fond')], ['white', valeur(regles('.nom-interlocuteur')[0]!, 'background')],
            ...['oui', 'non'].map(reponse => ['white', valeur(regles(`#fiche button[data-recruter="${reponse}"]`)[0]!, '--couleur-reponse')])
        ]) {
            const a = luminance(texte!), b = luminance(fond!);
            expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), `${texte} / ${fond}`).toBeGreaterThanOrEqual(4.5);
        }
    }
});
