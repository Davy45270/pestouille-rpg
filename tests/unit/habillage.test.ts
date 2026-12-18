import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import decode, { init } from '@jsquash/webp/decode.js';
import { expect, it } from 'vitest';
import { dureeFondu, impacts, ombreAuSol, battleFormation, explorationFormation, explorationZoom, HEIGHT, WIDTH, WORLD_HERO_SIZE } from '@pestouille/renderer-phaser/layout';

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
// Lot 1 de la v2 : la scène remplit tout l'écran ; le lieu, le groupe, les commandes et le journal sont posés dessus.
const largeurScene = (w: number): number => w;
const hauteurScene = (_w: number, h: number): number => h;

it('la scène occupe tout l’écran, sans marge, et les éléments du jeu sont posés dessus', () => {
    expect(html).toMatch(/class="scene-habillee">\s*<div id="scene"/);
    expect(valeur(regles('#scene')[0]!, 'inset')).toBe('0');
    expect(valeur(regles('#scene')[0]!, 'position')).toBe('absolute');
    expect(valeur(regles('#scene')[0]!, 'touch-action')).toBe('none');
    const pleinEcran = regles('main, #jeu, #panneau, .scene-habillee')[0]!;
    expect(valeur(pleinEcran, 'height')).toBe('100dvh');
    expect(valeur(pleinEcran, 'width')).toBe('100%');
    expect(css).toMatch(/env\(safe-area-inset-(top|bottom|left|right)/);
    expect(html).toMatch(/viewport-fit=cover/);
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

// Arbitrage du 25/11 (option a') : la taille du portrait se mesure au rendu, pour chaque interlocuteur et sur les 6 formats
// (tests/e2e/dialogue-hauteur.spec.ts). La colonne suit le dessin, plafonnée à 38 % : ici, le plafond et la place des paroles.
it.each(formats)('en %i × %i le dialogue remplit le bas de scène, portrait à gauche dans une colonne plafonnée à 38 pour cent', w => {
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
    const plafond = /^min\((\d+(?:\.\d+)?)%,/u.exec(valeur(colonnes, 'grid-template-columns'))?.[1];
    expect(plafond, 'colonne du portrait : min(<plafond>%, hauteur du portrait)').toBeDefined();
    const portrait = (largeur - 2 * (padding + bord)) * parseFloat(plafond!) / 100;
    expect(largeur / w).toBeGreaterThanOrEqual(.95);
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

it('les commandes de combat sont au pouce : grille de trois colonnes sur deux lignes, cases d’au moins 48 px', () => {
    expect(valeur(regles('#actions .commandes-combat')[0]!, 'grid-template-columns')).toBe('repeat(3, minmax(0, 1fr))');
    expect(valeur(regles('#actions .commandes-principales')[0]!, 'grid-template-rows')).toBe('repeat(2, minmax(48px, auto))');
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

it('les textes actifs assurent au moins 4,5:1 dans les deux modes de contraste', async () => {
    const wasm = createRequire(import.meta.url).resolve('@jsquash/webp/codec/dec/webp_dec.wasm');
    await init(await WebAssembly.compile(readFileSync(wasm)));
    const fichier = readFileSync('public/assets/e04-recrutement.webp');
    const image = await decode(fichier.buffer.slice(fichier.byteOffset, fichier.byteOffset + fichier.byteLength));
    const atlas = JSON.parse(readFileSync('public/assets/e04-recrutement.json', 'utf8')) as {
        frames: Record<string, { frame: { x: number; y: number } }>;
    };
    // Un pixel de trait clair et son voisin sombre pour chaque lettre dessinée.
    const lettres = {
        oui: [[41, 8, 41, 9], [47, 14, 48, 14], [54, 16, 54, 17]],
        non: [[43, 10, 42, 10], [50, 12, 49, 12], [57, 12, 56, 12]]
    } as const;
    const racine = regles(':root')[0]!;
    const renforce = regles(':root[data-contraste="true"]')[0]!;
    for (const mode of [racine, renforce + racine]) {
        const couleur = (v: string) => valeur(mode, `--${v}`);
        const parchemin = couleur('parchemin').match(/[0-9a-f]{2}/gu)!.map(canal => parseInt(canal, 16));
        const pixelSurParchemin = (x: number, y: number) => {
            const index = (y * image.width + x) * 4;
            const alpha = image.data[index + 3]! / 255;
            return '#' + parchemin.map((fond, i) => Math.round(image.data[index + i]! * alpha + fond * (1 - alpha))
                .toString(16).padStart(2, '0')).join('');
        };
        for (const [texte, fond] of [
            [couleur('encre'), couleur('panneau')], [couleur('encre'), couleur('fond')],
            ['white', couleur('selection-combat')], [couleur('sur-or'), couleur('or')], [couleur('sur-or'), couleur('parchemin')],
            [couleur('or'), couleur('fond')], [couleur('or'), couleur('panneau')],
            ['white', couleur('fond')], ['white', valeur(regles('.nom-interlocuteur')[0]!, 'background')]
        ]) {
            const a = luminance(texte!), b = luminance(fond!);
            expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), `${texte} / ${fond}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const [reponse, points] of Object.entries(lettres)) {
            const { x, y } = atlas.frames[`sprite-bouton-${reponse}`]!.frame;
            for (const [tx, ty, fx, fy] of points) {
                const texte = luminance(pixelSurParchemin(x + tx, y + ty));
                const fond = luminance(pixelSurParchemin(x + fx, y + fy));
                expect((texte + .05) / (fond + .05), `${reponse} (${tx}, ${ty})`).toBeGreaterThanOrEqual(4.5);
            }
        }
    }
});

it('[combat] au bureau, la rangée ennemie occupe toute la largeur, plafonnée au-dessus du menu agrandi (26/11)', () => {
    // Relevé du 26/11, 1280×800 (main dce1594) : le menu à ×1,5 commence à 493 px, les cartes ennemies finissent vers
    // 200 px, et le Roncier a deux renforts. La rangée large non plafonnée dépassait le menu de quelques pixels : elle
    // retombait dans la colonne de gauche (centre à 346 px sur 1280).
    const insets = { top: 200, bottom: 12, right: 1280 * .46, actionsTop: 493, minEnemySize: Math.ceil(800 * .22) + 1 };
    const f = battleFormation(1280, 800, insets);
    const rangee = [0, 1, 2].map(i => f.enemy(i, i === 0, 3));
    const gauche = Math.min(...rangee.map(e => e.x - e.size / 2)), droite = Math.max(...rangee.map(e => e.x + e.size / 2));
    expect(Math.abs((gauche + droite) / 2 - 640) / 1280).toBeLessThanOrEqual(.15);
    for (const e of rangee) expect(e.bottom + 8).toBeLessThanOrEqual(insets.actionsTop);
    // Contre-épreuve : un plafond sous la taille minimale d'un ennemi garde la colonne étroite.
    const bas = battleFormation(1280, 800, { ...insets, actionsTop: insets.top + insets.minEnemySize });
    expect(Math.max(...[0, 1, 2].map(i => bas.enemy(i, i === 0, 3).x))).toBeLessThan(1280 * .54);
});

it('le fondu distingue la rencontre du trajet et reste absent en mouvement réduit ou sur place', () => {
    expect(dureeFondu('village', 'foret', false)).toBe(220);
    expect(dureeFondu('foret', 'combat', false)).toBe(320);
    expect(dureeFondu('combat', 'combat', false)).toBe(0);
    expect(dureeFondu('foret', 'foret', false)).toBe(0);
    expect(dureeFondu('foret', 'combat', true)).toBe(0);
    expect(dureeFondu('combat', 'foret', true)).toBe(0);
    expect(dureeFondu(undefined, 'village', false)).toBe(0);
});

it('les ombres de contact restent plus étroites que les pieds et suivent la taille du sprite', () => {
    for (const taille of [16, 20, 52, 115]) {
        const { largeur, hauteur } = ombreAuSol(taille, taille * 1.2);
        expect(largeur).toBeCloseTo(taille * .7);
        expect(hauteur).toBeGreaterThanOrEqual(2);
        expect(hauteur).toBeLessThan(largeur / 3);
    }
});

it('un tour additionne les coups par cible sans masquer le soin ni son objet', () => {
    const bilans = impacts([
        { type: 'damage', targetId: 'a', amount: 4 }, { type: 'damage', targetId: 'a', amount: 12 },
        { type: 'heal', actorId: 'b', targetId: 'a', amount: 5 }, { type: 'heal', actorId: 'a', targetId: 'b', amount: 0 },
        { type: 'skipped', actorId: 'c' }
    ], { type: 'battle', commands: [{ type: 'item', actorId: 'b', itemId: 'healing_herb', targetId: 'a' }] });
    expect([...bilans]).toEqual([['a', { degats: 16, soin: 5, objet: 'healing_herb' }], ['b', { soin: 0 }]]);
});

it('la jauge de combat réserve au moins six pixels au rail sur écran étroit', () => {
    const grille = regles('[data-ecran="combat"] .membre .jauge')[0]!;
    const colonnes = valeur(grille, 'grid-template-columns');
    const minimum = /^max-content\s+minmax\((\d+)px,\s*1fr\)$/.exec(colonnes);
    expect(Number(minimum?.[1])).toBeGreaterThanOrEqual(6);
});
