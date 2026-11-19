// La scène affiche uniquement des illustrations livrées et lit l'état produit par le moteur.
import Phaser from 'phaser';
import type { BattleEvent, GameAction, GameState } from '@pestouille/engine';
import { HEIGHT, POSITIONS, regionOf, WIDTH } from './layout';
import { assetUrl, atlases, backgrounds, foeArt, heroArt, landmarks, redrawn, texture } from './sprites';

export class GameView extends Phaser.Scene {
    private previousNode: string | undefined;
    reduced = false;

    constructor(private readonly ready: () => void) { super('vue'); }

    preload(): void {
        for (const { key } of atlases) this.load.atlas(key, assetUrl(`${key}.webp`), assetUrl(`${key}.json`));
        for (const key of redrawn) this.load.image(key, assetUrl(`redessine/${key}.png`));
    }

    create(): void {
        for (const atlas of atlases) {
            if (this.textures.exists(atlas.key)) {
                const sheet = this.textures.get(atlas.key);
                for (const id of sheet.getFrameNames()) {
                    const frame = sheet.get(id);
                    frame.customPivot = true;
                    frame.pivotX = atlas.pivot.x;
                    frame.pivotY = atlas.pivot.y;
                }
            }
            for (const [tag, animation] of Object.entries(atlas.tags)) {
                this.anims.create({
                    key: `${atlas.key}/${tag}`,
                    frames: animation.frames.map((frame, index) => ({ key: atlas.key, frame, duration: animation.durations[index] ?? 100 })),
                    duration: animation.durations.reduce((sum, duration) => sum + duration, 0),
                    repeat: -1
                });
            }
        }
        this.ready();
    }

    visibleSprites(): { cle: string }[] {
        return this.children.list.flatMap(child => {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !child.visible || child.alpha === 0) return [];
            return [{ cle: child.frame.name === '__BASE' ? child.texture.key : child.frame.name }];
        });
    }

    private sprite(name: string, x: number, y: number, size: number): Phaser.GameObjects.Sprite {
        const { key, frame, atlas } = texture(name);
        const sprite = this.add.sprite(x, y, key, frame);
        const pivot = atlas?.pivot ?? { x: 0.5, y: 1 };
        return sprite.setOrigin(pivot.x, pivot.y).setScale(size / Math.max(sprite.width, sprite.height));
    }

    private backdrop(name: string): void {
        const { key, frame } = texture(name);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5);
        const scale = name === backgrounds.boss ? WIDTH / image.width : Math.max(WIDTH / image.width, HEIGHT / image.height);
        image.setScale(scale);
    }

    private hero(id: string, definition: string, x: number, y: number, moving: boolean, old?: [number, number]): Phaser.GameObjects.Sprite {
        const art = heroArt(id);
        const hero = this.sprite(art?.face ?? foeArt(definition), x, y, 83);
        if (!art || this.reduced) return hero;
        hero.play(moving ? art.walk : art.idle);
        if (moving && old) {
            hero.setPosition(...old);
            this.tweens.add({ targets: hero, x, y, duration: 470, onComplete: () => { hero.play(art.idle); } });
        }
        return hero;
    }

    render(s: GameState | undefined, action?: GameAction, events: readonly BattleEvent[] = []): void {
        this.tweens.killAll();
        this.children.removeAll(true);
        if (!s) { this.backdrop(backgrounds.village); return; }
        if (s.battle) this.battle(s, action, events);
        else this.world(s, action?.type === 'battle' && s.finished);
        this.previousNode = s.node;
    }

    private world(s: GameState, victory: boolean): void {
        const region = regionOf(s.node);
        const background = region === 'forest' ? backgrounds.forest : region === 'temple' ? backgrounds.temple : backgrounds.village;
        this.backdrop(background);
        const [x, y] = POSITIONS[s.node] ?? [240, 180];
        const sameRegion = this.previousNode !== undefined && regionOf(this.previousNode) === region;
        const old = sameRegion && this.previousNode ? POSITIONS[this.previousNode] : undefined;
        if (s.puzzle) { this.puzzle(s); return; }
        for (const [node, names] of Object.entries(landmarks)) {
            if (regionOf(node) !== region) continue;
            const [nx, ny] = POSITIONS[node] ?? [240, 180];
            names.forEach((name, i) => this.sprite(name, nx * 2 + (i - (names.length - 1) / 2) * 42, ny * 2 - 30, 68));
        }
        s.party.forEach((m, i) => {
            const offset = (i - (s.party.length - 1) / 2) * 46;
            const target = Math.max(42, Math.min(WIDTH - 42, x * 2 + offset));
            const hero = this.hero(m.id, m.definitionId, target, y * 2 + 45, !!old && this.previousNode !== s.node,
                old ? [old[0] * 2 + offset, old[1] * 2 + 45] : undefined);
            if (victory && !this.reduced && m.id === 'pestouille') hero.play('p02-pestouille/pestouille/victory');
        });
    }

    private battle(s: GameState, action: GameAction | undefined, events: readonly BattleEvent[]): void {
        const battle = s.battle;
        if (!battle) return;
        this.backdrop(battle.units.some(u => u.boss) ? backgrounds.boss : backgrounds.battle);
        battle.units.filter(u => u.team === 'player').forEach((u, i) => {
            const sprite = this.hero(u.id, u.definitionId, 210 + (i % 2) * 90, 305 + i * 57, false);
            if (u.hp <= 0) { sprite.setAlpha(0.3).stop(); return; }
            if (this.reduced || action?.type !== 'battle') return;
            const art = heroArt(u.id);
            if (!art) return;
            const strikes = events.some(e => e.actorId === u.id && (e.type === 'damage' || e.type === 'heal'));
            const hit = events.some(e => e.targetId === u.id && e.type === 'damage');
            const breath = action.commands.some(c => c.actorId === u.id && c.type === 'skill' && c.skillId === 'fire_breath');
            const animation = u.id === 'pestouille'
                ? strikes ? `p02-pestouille/pestouille/${breath ? 'breath' : 'attack'}` : hit ? 'p02-pestouille/pestouille/hurt' : undefined
                : strikes ? `m01-heros/${u.id}/attack` : undefined;
            if (animation) {
                sprite.once('animationcomplete', () => { sprite.play(art.idle); });
                sprite.play({ key: animation, repeat: 0 });
            }
        });
        battle.units.filter(u => u.team === 'enemy').forEach((u, i) => {
            if (u.hp <= 0) return;
            this.sprite(foeArt(u.definitionId, u.id), u.boss ? 675 : 610 + (i % 2) * 108, u.boss ? 402 : 328 + i * 60, u.boss ? 340 : 105);
        });
    }

    private puzzle(s: GameState): void {
        const puzzle = s.puzzle;
        if (!puzzle) return;
        if (puzzle.kind === 'switches') {
            puzzle.on.forEach((on, i) => this.sprite('lanterne', 270 + i * 140, 340, 120).setAlpha(on ? 1 : 0.5));
            return;
        }
        const tile = 72;
        const x = (column: number): number => WIDTH / 2 + (column + 0.5 - (puzzle.map[0]?.length ?? 0) / 2) * tile;
        const y = (row: number): number => 115 + (row + 1) * tile;
        puzzle.map.forEach((row, j) => row.split('').forEach((cell, i) => {
            this.sprite(cell === '#' ? 'bloc-pierre' : 'dalles', x(i), y(j), tile);
        }));
        this.sprite('plaque-pression', x(puzzle.plate[0]), y(puzzle.plate[1]), tile);
        this.sprite('bloc-pousser', x(puzzle.block[0]), y(puzzle.block[1]), tile);
        this.hero('pestouille', 'pestouille', x(puzzle.player[0]), y(puzzle.player[1]), false);
    }
}
