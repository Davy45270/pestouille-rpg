import { expect, it, vi } from 'vitest';
import { step } from '@pestouille/engine';
import { GameView } from '@pestouille/renderer-phaser';
import { ciblesSouffle, directionSouffle } from '@pestouille/renderer-phaser/souffle';
import { atlases, foeArt, heroes, texture } from '@pestouille/renderer-phaser/sprites';
import { data } from '../../apps/web/content';
import { rejeu } from '../../apps/web/rejeu';

vi.mock('phaser', () => ({
    default: { Scene: class { constructor(readonly key: string) {} }, Animations: { Events: { ANIMATION_UPDATE: 'animationupdate' } }, Math: {
        Linear: (a: number, b: number, fraction: number) => a + (b - a) * fraction
    } }
}));

class SpriteTemoin {
    x = 0;
    y = 0;
    width = 100;
    height = 100;
    originX = 0.5;
    originY = 0.5;
    get frame() { return { name: this.name, realWidth: this.width, realHeight: this.height }; }
    get texture() { return { key: this.key }; }
    scale = 1;
    destroy = vi.fn();

    constructor(public key: string, public name: string, x: number, y: number) { this.setPosition(x, y); }
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
    setOrigin(x: number, y = x) { this.originX = x; this.originY = y; return this; }
    setScale(scale: number) { this.scale = scale; return this; }
    setTexture(key: string, name: string) { this.key = key; this.name = name; return this; }
    setRotation() { return this; }
    setDisplaySize() { return this; }
    setDepth() { return this; }
    setAlpha() { return this; }
    setFlipX() { return this; }
    on() { return this; }
    once() { return this; }
    play() { return this; }
    stop() { return this; }
    getCenter() { const b = this.getBounds(); return { x: b.centerX, y: b.centerY }; }
    getBounds() {
        const width = this.width * this.scale, height = this.height * this.scale;
        const left = this.x - this.originX * width, top = this.y - this.originY * height;
        return { left, top, width, height, centerX: left + width / 2, centerY: top + height / 2 };
    }
}

it('le souffle part de la gueule de Pestouille, atteint l’ennemi visé et retire les deux effets', () => {
    const { state, action } = rejeu('souffle', data);
    if (action?.type !== 'battle') throw new Error('Tour de combat absent.');
    const choix = action.commands.find(c => c.type === 'skill' && c.actorId === 'pestouille' && c.skillId === 'fire_breath');
    if (choix?.type !== 'skill') throw new Error('Souffle absent.');
    const { events } = step(state, data, action);
    expect(ciblesSouffle(action, events, 'pestouille', 'fire_breath')).toEqual([choix.targetId]);
    expect(ciblesSouffle(action, [], 'pestouille', 'fire_breath')).toEqual([]);

    const view = new GameView(data, {}, () => {}, () => ({ top: 64, bottom: 107 }));
    const sprites: SpriteTemoin[] = [];
    const addCounter = vi.fn<(config: { onUpdate: (tween: { getValue: () => number }) => void; onComplete: () => void }) => void>();
    const camera = {
        width: 1264, height: 594, preRender: () => {}, setZoom: () => camera, centerOn: () => camera, stopFollow: () => camera, removeBounds: () => camera
    };
    Object.assign(view, {
        scale: { getParentBounds: () => false }, cameras: { main: camera }, children: { list: [] },
        add: { sprite: (x: number, y: number, key: string, frame: string) => {
            const sprite = new SpriteTemoin(key, frame, x, y);
            sprites.push(sprite);
            return sprite;
        } },
        tweens: { killAll: () => {}, addCounter }
    });
    const impact = vi.fn();
    view.render(state, action, events, { fige: false, impact });
    const projectile = sprites.find(sprite => sprite.name === 'sprite-boule-de-feu')!;
    expect(projectile.key).toBe('p02-pestouille');
    const trainee = sprites.find(sprite => sprite.name === 'sprite-trainee-souffle')!;
    expect(trainee.key).toBe('p02-pestouille');
    const pestouille = sprites.find(sprite => sprite.name === 'sprite-pestouille-souffle')!;
    const ennemi = state.battle!.units.find(unit => unit.id === choix.targetId)!;
    const cible = sprites.find(sprite => sprite.name === texture(foeArt(ennemi.definitionId, ennemi.id)).frame)!;
    const depart = pestouille.getBounds(), arrivee = cible.getBounds();
    const trajectoire = view.etatSouffle()[0]!;
    expect(trajectoire).toEqual({
        cadre: 'boule-de-feu', cible: choix.targetId,
        depart: { x: depart.left + .92 * depart.width, y: depart.top + .54 * depart.height },
        arrivee: { x: arrivee.centerX, y: arrivee.top + .49 * arrivee.height }
    });
    expect(projectile).toMatchObject(trajectoire.depart);
    expect(trainee).toMatchObject(trajectoire.depart);
    const tween = addCounter.mock.calls[0]![0];
    tween.onUpdate({ getValue: () => 1 });
    expect(projectile.x).toBeCloseTo(trajectoire.arrivee.x);
    expect(projectile.y).toBeCloseTo(trajectoire.arrivee.y);
    tween.onComplete();
    expect(projectile.destroy).toHaveBeenCalledOnce();
    expect(trainee.destroy).toHaveBeenCalledOnce();
    expect(impact).toHaveBeenCalledOnce();
    expect(view.etatSouffle()).toEqual([]);
});

it('Borin marche avec les trois poses de marche de son atlas', () => {
    expect(heroes.borin.walk).toBe('m01-heros/borin/walk');
    const atlas = atlases.find(({ key }) => key === 'm01-heros');
    expect(atlas?.tags['borin/walk']?.frames).toEqual(['sprite-borin-cote-b', 'sprite-borin-cote-c', 'sprite-borin-cote-d']);
});

// Arbitrage du 24/11 (E1492) : quand Pestouille souffle, il se tourne de profil vers sa cible, même au-dessus ou
// au-dessous de lui, pour afficher la pose breath de la planche.
it.each([
    [{ x: 8, y: -20 }, 'east'],
    [{ x: 8, y: 20 }, 'east'],
    [{ x: 0, y: -20 }, 'east'],
    [{ x: -8, y: -20 }, 'west'],
    [{ x: 20, y: -8 }, 'east'],
    [{ x: -20, y: -8 }, 'west']
] as const)('le vecteur %o tourne Pestouille de profil vers %s', (cible, orientation) => {
    expect(directionSouffle({ x: 0, y: 0 }, cible)).toBe(orientation);
});

it.each([true, false])('affiche les nombres et la feuille sur les cibles du tour, mouvement réduit %s', reduit => {
    const { state } = rejeu('combat', data);
    const cible = state.battle!.units.find(u => u.team === 'enemy')!.id;
    const vue = new GameView(data, {}, () => {});
    const ajouter = vi.fn(), minuter = vi.fn();
    const dessins: string[] = [], chiffres: string[] = [];
    const camera = {
        width: 390, height: 844, zoom: 1, preRender: () => {}, fadeEffect: { reset: vi.fn() },
        setZoom: () => camera, centerOn: () => camera, stopFollow: () => camera, removeBounds: () => camera
    };
    Object.assign(vue, {
        reduced: reduit, scale: { getParentBounds: () => false }, cameras: { main: camera }, children: { list: [] },
        add: {
            sprite: (x: number, y: number, key: string, frame: string) => {
                dessins.push(frame);
                return new SpriteTemoin(key, frame, x, y);
            },
            text: (x: number, y: number, texte: string) => {
                chiffres.push(texte);
                return new SpriteTemoin('', texte, x, y);
            }
        },
        time: { delayedCall: minuter }, tweens: { killAll: () => {}, add: ajouter }
    });
    vue.render(state, { type: 'battle', commands: [
        { type: 'item', actorId: 'lila', targetId: 'borin', itemId: 'healing_herb' }
    ] }, [
        { type: 'damage', actorId: 'nox', targetId: cible, amount: 12 },
        { type: 'heal', actorId: 'lila', targetId: 'borin', amount: 7 }
    ]);
    expect(chiffres).toEqual(['−12', '+7']);
    expect(dessins).toContain('sprite-feuille');
    expect(ajouter).toHaveBeenCalledTimes(reduit ? 0 : 2);
    expect(minuter).toHaveBeenCalledTimes(reduit ? 2 : 0);
});
