// La scène affiche uniquement des illustrations livrées et lit l'état produit par le moteur.
import Phaser from 'phaser';
import { blockTile, canEnter, exitDestination, gridNode, gridPosition, samePoint,
    type BattleEvent, type GameAction, type GameState, type GameData, type GridPosition, type TilePoint
} from '@pestouille/engine';
import { HEIGHT, mapProjection, regionOf, STEP_MS, WIDTH } from './layout';
import { assetUrl, atlases, backgrounds, foeArt, heroArt, landmarks, redrawn, texture } from './sprites';

export class GameView extends Phaser.Scene {
    private previousPosition: GridPosition | undefined;
    private readonly partySprites = new Map<string, Phaser.GameObjects.Sprite>();
    reduced = false;

    constructor(private readonly gameData: GameData, private readonly ready: () => void) { super('vue'); }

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

    private hero(id: string, definition: string, x: number, y: number): Phaser.GameObjects.Sprite {
        const art = heroArt(id);
        const hero = this.sprite(art?.face ?? foeArt(definition), x, y, 83);
        if (art && !this.reduced) hero.play(art.idle);
        return hero;
    }

    render(s: GameState | undefined, action?: GameAction, events: readonly BattleEvent[] = []): void {
        const position = s && !s.battle ? gridPosition(s, this.gameData) : undefined;
        const sameMap = position && position.mapId === this.previousPosition?.mapId;
        const party = new Set(sameMap ? s?.party.map(member => member.id) : []);
        for (const id of this.partySprites.keys()) {
            if (!party.has(id)) this.partySprites.delete(id);
        }
        const retained = new Set(this.partySprites.values());
        this.tweens.killAll();
        for (const child of [...this.children.list]) {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !retained.has(child) || this.reduced) {
                child.destroy();
            }
        }
        if (this.reduced) this.partySprites.clear();
        if (!s) this.backdrop(backgrounds.village);
        else if (s.battle) this.battle(s, action, events);
        else if (position) this.world(s, position, action?.type === 'battle' && s.finished);
        this.previousPosition = position;
    }

    private world(s: GameState, position: GridPosition, victory: boolean): void {
        const region = regionOf(s.node);
        const background = region === 'forest' ? backgrounds.forest : region === 'temple' ? backgrounds.temple : backgrounds.village;
        const { key, frame } = texture(background);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5).setDepth(-1);
        const map = this.gameData.maps?.[position.mapId];
        if (!map) return;
        const projection = mapProjection(map, image);
        image.setScale(projection.scale);
        const { point, cellWidth, cellHeight } = projection;

        for (const [node, location] of Object.entries(this.gameData.mapLocations ?? {})) {
            if (location.mapId !== map.id || !node.startsWith(`${region}.`)) continue;
            const active = !s.cleared.includes(node);
            const event = this.gameData.nodes[node]?.event;
            const foe = event?.kind === 'battle' ? this.gameData.encounters[event.encounter]?.foes[0]?.definitionId
                : event?.kind === 'boss' ? this.gameData.boss.unit.definitionId : undefined;
            if ((foe && !active) || (event?.kind === 'chest' && !active)
                || (event?.kind === 'puzzle' && (!active || node === s.node && s.puzzle))) continue;
            const [x, y] = point(location.at);
            const art = foe ? [foeArt(foe)] : landmarks[node] ?? [];
            art.forEach((name, i) => this.sprite(name, x + (i - (art.length - 1) / 2) * 18, y, foe ? 54 : 42).setDepth(y));
            if (art.length && !canEnter(this.gameData.world, node, s.flags)) this.sprite('grille', x, y + 2, 42).setDepth(y + 2);
        }
        for (const exit of map.exits) {
            if (gridNode(this.gameData, map.id, exit.at) || !exitDestination(this.gameData, map.id, exit)) continue;
            const [x, y] = point(exit.at);
            this.sprite('panneau', x, y, 38).setDepth(y);
        }

        if (s.puzzle) this.puzzle(s, point, Math.min(cellWidth, cellHeight));
        const [x, y] = point(position.at);
        const previous = this.previousPosition;
        const moving = previous?.mapId === map.id && !samePoint(previous.at, position.at);
        s.party.forEach((member, index) => {
            const offset = (index - (s.party.length - 1) / 2) * cellWidth * 0.63;
            const targetX = Phaser.Math.Clamp(x + offset, 20, WIDTH - 20), targetY = y + 3;
            const art = heroArt(member.id);
            let hero = this.partySprites.get(member.id);
            if (!hero) {
                hero = this.sprite(art?.face ?? foeArt(member.definitionId), targetX, targetY, 44);
                this.partySprites.set(member.id, hero);
            }
            const sprite = hero.setDepth(targetY);
            if (moving && !this.reduced) {
                if (position.at.x !== previous.at.x) sprite.setFlipX(position.at.x < previous.at.x);
                if (art) sprite.play(art.walk, true);
                this.tweens.add({ targets: sprite, x: targetX, y: targetY, duration: STEP_MS + 20,
                    onComplete: () => { if (art) sprite.play(art.idle, true); } });
            } else {
                sprite.setPosition(targetX, targetY);
                if (art && !this.reduced) sprite.play(art.idle, true);
            }
            if (victory && !this.reduced && member.id === 'pestouille') sprite.play('p02-pestouille/pestouille/victory');
        });
    }

    private battle(s: GameState, action: GameAction | undefined, events: readonly BattleEvent[]): void {
        const battle = s.battle;
        if (!battle) return;
        this.backdrop(battle.units.some(u => u.boss) ? backgrounds.boss : backgrounds.battle);
        battle.units.filter(u => u.team === 'player').forEach((u, i) => {
            const sprite = this.hero(u.id, u.definitionId, 210 + (i % 2) * 90, 305 + i * 57);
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

    private puzzle(s: GameState, point: (at: TilePoint) => [number, number], tile: number): void {
        const puzzle = s.puzzle;
        const anchor = this.gameData.mapLocations?.[s.node]?.at;
        if (!puzzle || !anchor) return;
        if (puzzle.kind === 'switches') {
            puzzle.on.forEach((on, i) => {
                const [x, y] = point({ x: anchor.x - 1 + i, y: anchor.y - 1 });
                this.sprite('lanterne', x, y, tile * 1.5).setAlpha(on ? 1 : 0.45).setDepth(y);
            });
            return;
        }
        const cell = (column: number, row: number): [number, number] => point(blockTile(anchor, column, row));
        for (const [row, cells] of puzzle.map.entries()) {
            for (const [column, terrain] of Array.from(cells).entries()) {
                const [x, y] = cell(column, row);
                this.sprite(terrain === '#' ? 'bloc-pierre' : 'dalles', x, y, tile);
            }
        }
        this.sprite('plaque-pression', ...cell(...puzzle.plate), tile);
        const [x, y] = cell(...puzzle.block);
        this.sprite('bloc-pousser', x, y, tile * 1.35).setDepth(y + 1);
    }
}

export function startRenderer(view: GameView): void {
    new Phaser.Game({
        type: Phaser.AUTO, parent: 'scene', width: WIDTH, height: HEIGHT, backgroundColor: '#131f33', pixelArt: true, audio: { noAudio: true },
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY }, scene: [view]
    });
}
