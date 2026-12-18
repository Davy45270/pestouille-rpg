import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { checkAssets, budgetProblems } from '../../scripts/assets-check';
import { gridPosition, newGame, step, type GameState } from '@pestouille/engine';
import { HEIGHT, mapProjection, WIDTH } from '@pestouille/renderer-phaser/layout';
import { atlases, backgrounds, foeArt, heroArt, heroes, texture, usedTextures } from '@pestouille/renderer-phaser/sprites';
import { data, playSlice } from './slice-bot';
import { margeNordVillage, bornesCameraVillage, projectionVillage, ZOOM_VILLAGE_CSS } from '../../packages/renderer-phaser/src/village';
import { Panel } from '../../apps/web/ui';
import { defaults } from '../../apps/web/options';

const checks = checkAssets(process.cwd());

describe('ressources de l’interface', () => {
    it('projette les cases dans le cadre entier du fond avec une seule échelle', () => {
        for (const background of [backgrounds.village, backgrounds.forest, backgrounds.temple]) {
            const { atlas, frame } = texture(background);
            const box = atlas?.frames[frame]?.frame;
            if (!box) throw new Error(`Fond absent de son atlas : ${background}`);
            const { scale, cellWidth, cellHeight, point } = mapProjection({ width: 32, height: 24 }, { width: box.w, height: box.h });
            expect(cellWidth * 32).toBeCloseTo(box.w * scale);
            expect(cellHeight * 24).toBeCloseTo(box.h * scale);
            expect(cellWidth * 32).toBeLessThanOrEqual(WIDTH);
            expect(cellHeight * 24).toBeLessThanOrEqual(HEIGHT);
            const [x, y] = point({ x: 0, y: 0 });
            const [nextX, nextY] = point({ x: 1, y: 1 });
            expect(nextX - x).toBeCloseTo(cellWidth);
            expect(nextY - y).toBeCloseTo(cellHeight);
        }
    });
    it('[E927][E013] les images des planches sont attribuées sous licence CC-BY-SA-4.0', () => { expect(checks.licences).toEqual([]); });
    it('[E1046] les fichiers livrés ont des empreintes exactes dans les deux sens', () => { expect(checks.empreintes).toEqual([]); });
    it('[E927][E941][E264] chaque cadre a une provenance dans son atlas', () => { expect(checks.provenance).toEqual([]); });
    it('[E932][E289] tous les manifestes respectent le contrat minimal', () => { expect(checks.manifestes).toEqual([]); });
    it('[E932][E295] chaque sprite détouré a des pixels transparents et opaques', () => { expect(checks.alpha).toEqual([]); });
    it('[E296] les tags désignent des cadres avec des durées positives', () => { expect(checks.tags).toEqual([]); });
    it('[E932][E297] aucun cadre ne sort de son atlas', () => { expect(checks.cadres).toEqual([]); });
    it('les WebP livrés respectent les plafonds individuels et le plafond global', () => { expect(checks.budget).toEqual([]); });
    it('les plafonds WebP individuels et le total suivent le poids livré avec au plus 2 % de marge', () => {
        const { totalWebpOctets, maxWebpOctets } = JSON.parse(readFileSync('assets-budget.json', 'utf8')) as {
            totalWebpOctets: number; maxWebpOctets: Record<string, number>;
        };
        const root = 'public/assets';
        const taille = (file: string): number => statSync(join(root, file)).size;
        const total = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.webp'))
            .reduce((somme, f) => somme + taille(f), 0);
        for (const [poids, plafond] of [[total, totalWebpOctets], ...Object.entries(maxWebpOctets).map(([f, plafond]) => [taille(f), plafond] as const)] as const) {
            expect(plafond).toBeGreaterThanOrEqual(poids);
            expect(plafond).toBeLessThanOrEqual(poids * 1.02);
        }
    });
    it('le bestiaire révèle le nom et la couleur dès la rencontre, sur le même cadre', () => {
        const initial = newGame(data, 'croquis');
        const { actions } = playSlice('croquis');
        let rencontre = initial;
        for (const action of actions) {
            rencontre = step(rencontre, data, action).state;
            if (rencontre.battle) break;
        }
        const creature = rencontre.battle?.units.find(unit => unit.team === 'enemy');
        if (!creature) throw new Error('Une rencontre est attendue dans la forêt');
        const cadre = foeArt(creature.definitionId);
        class ElementTemoin {
            readonly children: ElementTemoin[] = [];
            readonly dataset: Record<string, string> = {};
            readonly style = {};
            readonly classes = new Set<string>();
            readonly classList = {
                add: (value: string) => this.classes.add(value),
                toggle: (value: string, present: boolean) => { if (present) this.classes.add(value); else this.classes.delete(value); return present; }
            };
            textContent = '';
            append(...children: ElementTemoin[]): void { this.children.push(...children); }
            prepend(...children: ElementTemoin[]): void { this.children.unshift(...children); }
            replaceChildren(): void { this.children.length = 0; }
            addEventListener = vi.fn();
            setAttribute = vi.fn();
            removeAttribute = vi.fn();
            toggleAttribute = vi.fn();
            descendants(): ElementTemoin[] { return this.children.flatMap(child => [child, ...child.descendants()]); }
        }
        const fiche = new ElementTemoin();
        const racine = { querySelector: (selecteur: string) => selecteur === '#fiche' ? fiche : null };
        vi.stubGlobal('document', { createElement: () => new ElementTemoin(), querySelector: () => new ElementTemoin() });
        vi.stubGlobal('HTMLImageElement', class extends ElementTemoin {});
        try {
            const panel = new Panel(racine as unknown as HTMLElement, () => {}, () => false, () => {}, defaults, () => {});
            const ouvrir = (etat: GameState) => {
                panel.ouvrir('camp', etat, data);
                return fiche.descendants();
            };
            const avant = ouvrir(initial);
            const apres = ouvrir(rencontre);
            const entree = (elements: ElementTemoin[], sprite: string) =>
                elements.find(el => el.children[0]?.dataset.sprite === sprite);
            const croquisAvant = entree(avant, cadre);
            const croquisApres = entree(apres, cadre);
            const nom = data.names[creature.definitionId];
            expect(nom).toBeDefined();
            expect(croquisAvant?.children[0]?.classes.has('silhouette')).toBe(true);
            expect(croquisAvant?.children[1]?.textContent).toBe(`??? — ${data.presentation?.regions.forest}`);
            expect(avant.map(el => el.textContent)).not.toContain(nom);
            expect(croquisAvant?.children[0]?.dataset.cadre).toBe(croquisApres?.children[0]?.dataset.cadre);
            expect(croquisApres?.children[0]?.classes.has('silhouette')).toBe(false);
            expect(croquisApres?.children[1]?.textContent).toBe(nom);
            expect(entree(apres, 'florifeu')?.children[1]?.textContent).toBe('??? — région lointaine');
        } finally { vi.unstubAllGlobals(); }
        expect(rencontre.bestiary).toEqual([]);
    });
    it('[E300] le validateur identifie un asset absent et un atlas sans alpha', () => {
        const root = mkdtempSync(join(tmpdir(), 'pestouille-assets-'));
        try {
            cpSync('assets', join(root, 'assets'), { recursive: true });
            cpSync('public', join(root, 'public'), { recursive: true });
            cpSync('assets-budget.json', join(root, 'assets-budget.json'));
            rmSync(join(root, 'public/assets/e03-interface.webp'));
            const exportPath = join(root, 'assets/export/e03-menu.png');
            const sansAlpha = readFileSync(exportPath);
            sansAlpha[25] = 2;
            writeFileSync(exportPath, sansAlpha);
            const errors = checkAssets(root);
            expect(errors.empreintes).toContain('public/assets/e03-interface.webp : fichier de la liste livré absent');
            expect(errors.alpha).toContainEqual(expect.stringMatching(/^e03-menu\.png : .*canal alpha/));
        } finally { rmSync(root, { recursive: true, force: true }); }
    });
    it('un dépassement individuel ou global est détecté', () => {
        expect(budgetProblems({ 'a.webp': 2, 'b.webp': 5 }, { totalWebpOctets: 6, maxWebpOctets: { 'a.webp': 1, 'b.webp': 8 } }))
            .toEqual(['a.webp : 2 octets, plafond 1', 'Total WebP : 7 octets, plafond 6']);
    });
    it('chaque clé employée est chargée et la vue ne dessine que des sprites', () => {
        for (const name of usedTextures) expect(texture(name).key, name).toBeTruthy();
        expect(readFileSync('packages/renderer-phaser/src/view.ts', 'utf8')).not.toMatch(/fillRect|\bGraphics\b|\.add\.graphics/);
        const tags = new Set(atlases.flatMap(({ key, tags }) => Object.keys(tags).map(tag => `${key}/${tag}`)));
        for (const id of Object.keys(data.heroes)) {
            const hero = heroArt(id);
            expect(hero, id).toBeDefined();
            expect(hero && tags.has(hero.idle)).toBe(true);
            expect(hero && tags.has(hero.walk)).toBe(true);
        }
    });
    it('[E213] Pestouille a un portrait, un profil de terrain et un mini-portrait', () => {
        expect(Object.values(heroes.pestouille).slice(0, 3).map(name => texture(name).frame)).toEqual([
            'sprite-pestouille-cote-a', 'sprite-pestouille-portrait', 'sprite-mini-pestouille'
        ]);
    });
    it('[E214] Lila a un portrait, un profil de terrain et un mini-portrait', () => {
        expect(Object.values(heroes.lila).slice(0, 3).map(name => texture(name).frame)).toEqual([
            'sprite-lila-cote-a', 'sprite-lila-portrait', 'sprite-mini-lila'
        ]);
    });
    it('[E215] Borin a un portrait, un profil de terrain et un mini-portrait', () => {
        expect(Object.values(heroes.borin).slice(0, 3).map(name => texture(name).frame)).toEqual([
            'sprite-borin-cote-a', 'sprite-borin-portrait', 'sprite-mini-borin'
        ]);
    });
    it('[E216] Nox a un portrait, un profil de terrain et un mini-portrait', () => {
        expect(Object.values(heroes.nox).slice(0, 3).map(name => texture(name).frame)).toEqual([
            'sprite-nox-cote-a', 'sprite-nox-portrait', 'sprite-mini-nox'
        ]);
    });
    it('[E217] Églantine a les deux fichiers redessinés', () => {
        for (const id of ['eglantine-portrait', 'eglantine-terrain']) {
            expect(texture(id)).toMatchObject({ key: id, frame: undefined });
            expect(readFileSync(`public/assets/redessine/${id}.png`).length).toBeGreaterThan(0);
        }
    });
});

it('[E505][E507] la projection du village avance de quatre cases au zoom de jeu', () => {
    const initial = newGame(data, 'camera');
    const position = gridPosition(initial, data)!;
    const map = data.maps![position.mapId]!;
    const { point, bounds } = projectionVillage(map);
    const [startX] = point(position.at);
    let moved = initial;
    for (let offset = 1; offset <= 4; offset++) {
        moved = step(moved, data, { type: 'walk', to: { x: position.at.x + offset, y: position.at.y } }).state;
    }
    const [endX] = point(gridPosition(moved, data)!.at);
    expect((endX - startX) * ZOOM_VILLAGE_CSS).toBe(4 * 32);
    for (const width of [390, 360, 1280]) {
        const demi = width / (2 * ZOOM_VILLAGE_CSS);
        const cadrer = (x: number) => 2 * demi >= bounds.width ? bounds.width / 2 : Math.max(demi, Math.min(x, bounds.width - demi));
        if (width < bounds.width * ZOOM_VILLAGE_CSS) expect(cadrer(endX)).toBeGreaterThan(cadrer(startX));
        else expect(cadrer(endX)).toBe(cadrer(startX));
    }
});

it('en 1280×800, la forêt complète les deux côtés du village sans déplacer les cases', () => {
    const { bounds, cell } = projectionVillage({ width: 32, height: 24 });
    const largeur = 1280 / ZOOM_VILLAGE_CSS, hauteur = 800 / ZOOM_VILLAGE_CSS;
    const zone = bornesCameraVillage(bounds, largeur, 0, hauteur - bounds.height);
    expect(zone.width * ZOOM_VILLAGE_CSS).toBe(1280);
    expect(zone.height * ZOOM_VILLAGE_CSS).toBe(800);
    expect((bounds.left - zone.left) * ZOOM_VILLAGE_CSS).toBe(128);
    expect((zone.left + zone.width - bounds.left - bounds.width) * ZOOM_VILLAGE_CSS).toBe(128);
    expect(cell(zone.left + 144 / ZOOM_VILLAGE_CSS, 8)).toEqual({ x: 0, y: 0 });
    expect(bornesCameraVillage(bounds, 844 / ZOOM_VILLAGE_CSS, 12, 24))
        .toEqual({ ...bounds, top: -12, height: bounds.height + 36 });
});

it.each([[390, 844], [360, 740], [844, 390], [1280, 800]] as const)('dégage toute la première rangée jouable en %i×%i', (w, h) => {
    const { cellHeight } = projectionVillage({ width: 32, height: 24 });
    const terrain = data.maps![data.mapLocations!['village.place']!.mapId]!.terrain;
    const nord = terrain.findIndex(ligne => ligne.includes('.')) * cellHeight;
    const garde = w === 1280 ? 168 : 116;
    expect(garde).toBeLessThan(h);
    const marge = margeNordVillage(garde, ZOOM_VILLAGE_CSS, nord);
    expect((nord + marge) * ZOOM_VILLAGE_CSS).toBeGreaterThanOrEqual(garde);
});

it('chaque espèce du manifeste possède son illustration de combat et son cadre au village', () => {
    const arts = JSON.parse(readFileSync('packages/renderer-phaser/src/creatures.json', 'utf8')) as Record<string, string>;
    const village = JSON.parse(readFileSync('public/assets/cartes/personnages-village.json', 'utf8')) as {
        frames: Record<string, { personnage: string; frame: { w: number; h: number } }>
    };
    const origines = JSON.parse(readFileSync('assets/provenance.json', 'utf8')) as {
        assets: { atlas: string; id: string; planche: string; boite: number[] }[]
    };
    expect(Object.keys(arts).sort()).toEqual(Object.keys(data.species!).sort());
    for (const [id, art] of Object.entries(arts)) {
        expect(foeArt(id)).toBe(art);
        const { key, atlas, frame } = texture(art);
        const source = origines.assets.find(a => a.atlas === 'public/assets/cartes/personnages-village.png' && a.id === `sprite-${id}`);
        expect(source?.planche).toBe(`${key}.png`);
        if (atlas && frame) {
            const { x, y, w, h } = atlas.frames[frame]!.frame;
            expect(source?.boite).toEqual([x, y, x + w, y + h]);
        }
        const cadre = village.frames[`sprite-${id}`]!;
        expect(cadre.personnage).toBe(id);
        expect(Math.min(cadre.frame.w, cadre.frame.h)).toBeGreaterThan(0);
    }
});
