// La scène affiche uniquement des illustrations livrées et lit l'état produit par le moteur.
import Phaser from 'phaser';
import { blockTile, canEnter, exitDestination, facingAfterStep, gridNode, gridPosition, samePoint,
    type BattleEvent, type Facing, type GameAction, type GameState, type GameData, type GridPosition, type TilePoint
} from '@pestouille/engine';
import { battleFeedback, coverZoom, explorationZoom, HEIGHT, mapProjection, regionOf, STEP_MS, WIDTH } from './layout';
import { assetUrl, atlases, backgrounds, explorationBackground, foeArt, heroArt, landmarks, pestouillePose, redrawn, texture } from './sprites';

export class GameView extends Phaser.Scene {
    private previousPosition: GridPosition | undefined;
    private facing: Facing = 'east';
    private readonly partySprites = new Map<string, Phaser.GameObjects.Sprite>();
    private cameraFrame: (() => void) | undefined;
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
        const resize = (): void => { this.cameraFrame?.(); };
        this.scale.on(Phaser.Scale.Events.RESIZE, resize);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.scale.off(Phaser.Scale.Events.RESIZE, resize);
        });
        this.ready();
    }

    visibleSprites(): { cle: string; miroir: boolean }[] {
        return this.children.list.flatMap(child => {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !child.visible || child.alpha === 0) return [];
            return [{ cle: child.frame.name === '__BASE' ? child.texture.key : child.frame.name, miroir: child.flipX }];
        });
    }

    cameraPosition(): { x: number; y: number; zoom: number } {
        const { scrollX, scrollY, zoom } = this.cameras.main;
        return { x: scrollX, y: scrollY, zoom };
    }

    private sprite(name: string, x: number, y: number, size: number): Phaser.GameObjects.Sprite {
        const { key, frame, atlas } = texture(name);
        const sprite = this.add.sprite(x, y, key, frame);
        const pivot = atlas?.pivot ?? { x: 0.5, y: 1 };
        return sprite.setOrigin(pivot.x, pivot.y).setScale(size / Math.max(sprite.width, sprite.height));
    }

    private backdrop(name: string): Phaser.GameObjects.Sprite {
        const { key, frame } = texture(name);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5);
        return image.setScale(coverZoom(WIDTH, HEIGHT, image.width, image.height));
    }

    render(s: GameState | undefined, action?: GameAction, events: readonly BattleEvent[] = []): void {
        // La sortie du titre change la hauteur du parent sans événement de redimensionnement de la fenêtre.
        this.cameraFrame = undefined;
        if (this.scale.getParentBounds()) this.scale.refresh();
        const current = s && gridPosition(s, this.gameData);
        if (action?.type === 'walk' || action?.type === 'push') {
            this.facing = facingAfterStep(this.facing, this.previousPosition, current);
        }
        const position = s?.battle ? undefined : current;
        const sameMap = position && position.mapId === this.previousPosition?.mapId;
        const party = new Set(sameMap ? s?.party.map(member => member.id) : []);
        for (const id of this.partySprites.keys()) {
            if (!party.has(id)) this.partySprites.delete(id);
        }
        const retained = new Set(this.partySprites.values());
        this.cameras.main.stopFollow().removeBounds();
        this.tweens.killAll();
        for (const child of [...this.children.list]) {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !retained.has(child) || this.reduced) {
                child.destroy();
            }
        }
        if (this.reduced) this.partySprites.clear();
        if (!s) {
            this.backdrop(backgrounds.village);
            this.cameraFrame = () => {
                const camera = this.cameras.main;
                camera.setZoom(coverZoom(camera.width, camera.height, WIDTH, HEIGHT)).centerOn(WIDTH / 2, HEIGHT / 2);
            };
        }
        else if (s.battle) this.battle(s, action, events);
        else if (position) this.world(s, position, action?.type === 'battle' && s.finished);
        this.cameraFrame?.();
        this.previousPosition = position;
    }

    private world(s: GameState, position: GridPosition, victory: boolean): void {
        const region = regionOf(s.node);
        const background = explorationBackground(region);
        const { key, frame } = texture(background);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5).setDepth(-1);
        const map = this.gameData.maps?.[position.mapId];
        if (!map) return;
        const projection = mapProjection(map, image);
        image.setScale(projection.scale);
        const { point, cellWidth, cellHeight, bounds } = projection;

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
            const targetX = Phaser.Math.Clamp(x + offset, bounds.left + 14, bounds.left + bounds.width - 14), targetY = y + 3;
            const art = heroArt(member.id);
            const pose = member.id === this.gameData.presentation?.leader ? pestouillePose(this.facing, 'idle') : undefined;
            let hero = this.partySprites.get(member.id);
            if (!hero) {
                const name = pose?.frame.slice('sprite-'.length) ?? art?.profile ?? foeArt(member.definitionId);
                hero = this.sprite(name, targetX, targetY, 52);
                this.partySprites.set(member.id, hero);
            }
            const sprite = hero.setDepth(targetY);
            if (pose) sprite.setFlipX(pose.flip).setScale(52 / 64 * pose.scale);
            const idle = pose?.animation ?? art?.idle;
            if (moving && !this.reduced) {
                if (!pose && position.at.x !== previous.at.x) sprite.setFlipX(position.at.x < previous.at.x);
                const walk = pose ? pestouillePose(this.facing, 'walk').animation : art?.walk;
                if (walk) sprite.play(walk, true);
                const { x: startX, y: startY } = sprite;
                this.tweens.addCounter({
                    from: 0, to: 1, duration: STEP_MS + 20, ease: 'Sine.InOut',
                    onUpdate: tween => {
                        const progress = tween.getValue() ?? 1;
                        const lift = Math.sin(Math.PI * progress) * 3;
                        sprite.setPosition(Phaser.Math.Linear(startX, targetX, progress), Phaser.Math.Linear(startY, targetY, progress) - lift);
                    },
                    onComplete: () => { if (idle) sprite.play(idle, true); }
                });
            } else {
                sprite.setPosition(targetX, targetY);
                if (idle && !this.reduced) sprite.play(idle, true);
            }
            if (victory && !this.reduced && pose) {
                const celebration = pestouillePose(this.facing, 'victory');
                sprite.setScale(52 / 64 * celebration.scale).play(celebration.animation);
            }
        });
        const leader = this.partySprites.get(this.gameData.presentation?.leader ?? s.party[0]?.id ?? '') ?? this.partySprites.values().next().value;
        if (!leader) return;
        this.cameraFrame = () => {
            const camera = this.cameras.main;
            camera.setZoom(explorationZoom(camera.width, camera.height, bounds));
            camera.setBounds(bounds.left, bounds.top, bounds.width, bounds.height);
            if (this.reduced) camera.centerOn(leader.x, leader.y);
            else camera.startFollow(leader, true);
        };
    }

    private battle(s: GameState, action: GameAction | undefined, events: readonly BattleEvent[]): void {
        const battle = s.battle;
        if (!battle) return;
        this.backdrop(battle.units.some(u => u.boss) ? backgrounds.boss : backgrounds.battle);
        const formation: { sprite: Phaser.GameObjects.Sprite; column: number; y: number; size: number; scale?: number }[] = [];
        battle.units.filter(u => u.team === 'player').forEach((u, i) => {
            const art = heroArt(u.id);
            const pose = u.id === this.gameData.presentation?.leader ? pestouillePose(this.facing, 'idle') : undefined;
            const name = pose?.frame.slice('sprite-'.length) ?? art?.profile ?? foeArt(u.definitionId);
            const sprite = this.sprite(name, 0, 0, 83);
            if (pose) sprite.setFlipX(pose.flip);
            const idle = pose?.animation ?? art?.idle;
            if (idle && !this.reduced) sprite.play(idle);
            const placement = { sprite, column: 0.16 + (i % 2) * 0.21, y: 246 + Math.floor(i / 2) * 68,
                size: 98, scale: pose?.scale ?? 1 };
            formation.push(placement);
            if (u.hp <= 0) { sprite.setAlpha(0.3).stop(); return; }
            if (this.reduced || action?.type !== 'battle' || !idle) return;
            const { strikes, hit } = battleFeedback(events, u.id);
            const breath = action.commands.some(c => c.actorId === u.id && c.type === 'skill' && c.skillId === this.gameData.presentation?.breath);
            const reaction = strikes ? (breath ? 'breath' : 'attack') : hit ? 'hurt' : undefined;
            const reactionPose = pose && reaction ? pestouillePose(this.facing, reaction) : undefined;
            const animation = reactionPose?.animation ?? (!pose && strikes ? `m01-heros/${u.id}/attack` : undefined);
            if (animation) {
                placement.scale = reactionPose?.scale ?? placement.scale;
                sprite.once('animationcomplete', () => {
                    sprite.play(idle);
                    if (pose && placement.scale !== pose.scale) {
                        sprite.setScale(sprite.scaleX * pose.scale / placement.scale);
                        placement.scale = pose.scale;
                    }
                });
                sprite.play({ key: animation, repeat: 0 });
            }
        });
        battle.units.filter(u => u.team === 'enemy').forEach((u, i) => {
            if (u.hp <= 0) return;
            const size = u.boss ? 340 : 115;
            const sprite = this.sprite(foeArt(u.definitionId, u.id), 0, 0, size);
            formation.push({ sprite, column: u.boss ? 0.75 : 0.62 + (i % 2) * 0.23, y: u.boss ? 313 : 248 + (i % 3) * 31, size });
        });
        this.cameraFrame = () => {
            const camera = this.cameras.main;
            const zoom = coverZoom(camera.width, camera.height, WIDTH, HEIGHT);
            const visibleWidth = camera.width / zoom;
            camera.setZoom(zoom).centerOn(WIDTH / 2, HEIGHT / 2);
            for (const { sprite, column, y, size, scale = 1 } of formation) {
                sprite.setPosition(WIDTH / 2 + (column - 0.5) * visibleWidth, y);
                // Deux camps visibles également en portrait, même devant un grand boss.
                const fittedSize = Math.min(size, visibleWidth * (size > 150 ? 0.46 : 0.20));
                const frame = sprite.texture.get(sprite.frame.name);
                sprite.setScale(fittedSize / Math.max(frame.realWidth, frame.realHeight) * scale);
            }
        };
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
        scale: { mode: Phaser.Scale.RESIZE }, scene: [view]
    });
}
