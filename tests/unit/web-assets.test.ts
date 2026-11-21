import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkAssets, budgetProblems } from '../../scripts/assets-check';
import { gridPosition, newGame, step } from '@pestouille/engine';
import { coverZoom, explorationZoom, HEIGHT, mapProjection, WIDTH } from '@pestouille/renderer-phaser/layout';
import { atlases, backgrounds, heroArt, heroes, texture, usedTextures } from '@pestouille/renderer-phaser/sprites';
import { data } from './slice-bot';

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
    it('[E927][E013] les images des planches sont attribuées sous licence LicenseRef-David-Prive-Tous-Droits-Reserves', () => { expect(checks.licences).toEqual([]); });
    it('[E1046] les fichiers livrés ont des empreintes exactes dans les deux sens', () => { expect(checks.empreintes).toEqual([]); });
    it('[E927][E941][E264] chaque cadre a une provenance dans son atlas', () => { expect(checks.provenance).toEqual([]); });
    it('[E932][E289] tous les manifestes respectent le contrat minimal', () => { expect(checks.manifestes).toEqual([]); });
    it('[E932][E295] chaque sprite détouré a des pixels transparents et opaques', () => { expect(checks.alpha).toEqual([]); });
    it('[E296] les tags désignent des cadres avec des durées positives', () => { expect(checks.tags).toEqual([]); });
    it('[E932][E297] aucun cadre ne sort de son atlas', () => { expect(checks.cadres).toEqual([]); });
    it('les WebP livrés respectent les plafonds individuels et le plafond global', () => { expect(checks.budget).toEqual([]); });
    it('les plafonds du total WebP et de la planche 02 suivent le poids livré avec au plus 2 % de marge', () => {
        const { totalWebpOctets, maxWebpOctets } = JSON.parse(readFileSync('assets-budget.json', 'utf8')) as {
            totalWebpOctets: number; maxWebpOctets: Record<string, number>;
        };
        const root = 'public/assets';
        const taille = (file: string): number => statSync(join(root, file)).size;
        const total = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.webp'))
            .reduce((somme, f) => somme + taille(f), 0);
        for (const [poids, plafond] of [[total, totalWebpOctets], [taille('p02-pestouille.webp'), maxWebpOctets['p02-pestouille.webp']!]] as const) {
            expect(plafond).toBeGreaterThanOrEqual(poids);
            expect(plafond).toBeLessThanOrEqual(poids * 1.02);
        }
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

it('[E505][E507] le cadrage zoomé conserve une marge de suivi sur quatre pas depuis le village', () => {
    const initial = newGame(data, 'camera');
    const position = gridPosition(initial, data)!;
    const map = data.maps?.[position.mapId];
    const { atlas, frame } = texture(backgrounds.village);
    const rect = frame && atlas.frames[frame]?.frame;
    if (!map || !rect) throw new Error('Carte ou fond du village absent');
    const { bounds, point } = mapProjection(map, { width: rect.w, height: rect.h });
    let moved = initial;
    for (let offset = 1; offset <= 4; offset++) {
        moved = step(moved, data, { type: 'walk', to: { x: position.at.x + offset, y: position.at.y } }).state;
    }
    const [startX] = point(position.at);
    const [endX] = point(gridPosition(moved, data)!.at);
    expect(endX).toBeGreaterThan(startX);
    for (const [width, height] of [[390, 475], [360, 415], [1280, 610]] as const) {
        const zoom = explorationZoom(width, height, bounds);
        expect(zoom).toBeGreaterThan(coverZoom(width, height, WIDTH, HEIGHT));
        const halfView = width / (2 * zoom);
        const clamped = (x: number) => Math.max(bounds.left + halfView, Math.min(x, bounds.left + bounds.width - halfView));
        expect(clamped(endX)).toBeGreaterThan(clamped(startX));
    }
});
