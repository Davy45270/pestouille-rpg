// La scène affiche uniquement des illustrations livrées et lit l'état produit par le moteur.
import Phaser from 'phaser';
import { blockTile, canEnter, currentDialogue, encounterAt, exitDestination, facingAfterStep, gridNode, gridPosition, samePoint,
    type BattleEvent, type Facing, type GameAction, type GameState, type GameData, type GridPosition, type TilePoint
} from '@pestouille/engine';
import { dureeFondu, impacts, ombreAuSol, avanceRangee, battleFeedback, battleFormation, coverZoom, explorationFormation, explorationZoom, gridProjection, HEIGHT, mapProjection, placerSurTrace, regionOf, STEP_MS, traceDuGroupe, WIDTH, WORLD_HERO_SIZE } from './layout';
import { animationsHabitant, assetUrl, atlases, attaques, backgrounds, decalageRepere, explorationBackground, foeArt, heroArt, itemArt, landmarks, pestouillePose, posesSecondaires, reactionsPestouille, redrawn, reposDirectionnel, texture } from './sprites';

import tableVillage from '../../../assets/cartes/tuiles-village.json';
import carteVillage from '../../../content/tiled/village.json';
import { poseHabitant, margeNordVillage, bornesCameraVillage, centreLocuteurVillage, PERSONNAGES_VILLAGE, projectionVillage, ZOOM_VILLAGE_CSS } from './village';
import { cadresAnimation } from './cadres-animation';
import { CARTES_EN_TUILES, caseHorsSolTemple, casesHorsSolPeint, DECOR_TEMPLE, decorTemple, PALETTE_TEMPLE, recolorer, TUILE_TEMPLE_MUR, TUILE_TEMPLE_SOL, tuilesInterieur } from './sol';
import { ajusterPestouille, profilsPestouille } from './echelle-pestouille';
import { bouleDeFeu, ciblesSouffle, directionSouffle, trajetSouffle } from './souffle';

/** Facteur entier des tuiles de 16 px de l'intérieur du temple (A2 : pixels nets). */
const ECHELLE_TUILES = 2;
const SOL_VILLAGE = 'village-sol';
const LISIERE_VILLAGE = 'lisiere';
const cadrePersonnageVillage = (id: string | number, atlas?: string): string =>
    atlas ? `sprite-${atlas}-${String(id).replace(/^sprite-/u, '')}` : `sprite-${id}`;
const carteVillageId = 'village_lucioles_overworld';
const decorsEnTuiles = carteVillage.tilesets[1]!.tiles!;
const cleDecorVillage = (nom: string): string => `village/${nom}`;
const fichierDecor = (image: string): string => image.slice(image.lastIndexOf('/') + 1);
/** Teinte des blocs de mur de l'intérieur du temple : plus sombres que les dalles du sol. */
const TEINTE_MUR = 0x2c3646;   // ombre de la rampe « pierre » (PALETTE_TEMPLE)

function proprieteTiled(objet: Phaser.Types.Tilemaps.TiledObject, nom: string): string | undefined {
    const properties = objet.properties as { name: string; value: string }[] | undefined;
    return properties?.find(p => p.name === nom)?.value;
}

export class GameView extends Phaser.Scene {
    private previousNode: string | undefined;
    private previousPosition: GridPosition | undefined;
    /** Cases quittées par Pestouille sur la carte courante, la plus récente d'abord : les suiveurs marchent dessus. */
    private tracesMeneur: TilePoint[] = [];
    /** Case de chaque membre du groupe, et si elle est murée (crochet de test). */
    private casesGroupe: { id: string; at: TilePoint; muree: boolean }[] = [];
    // Case vers laquelle Pestouille marche, en coordonnées du monde (hors du village) : elle reste toujours à l'écran.
    private caseDevant: { x: number; y: number; width: number; height: number } | undefined;
    private facing: Facing = 'east';
    private readonly partySprites = new Map<string, Phaser.GameObjects.Sprite>();
    private battleSprites: { id: string; sprite: Phaser.GameObjects.Sprite; team: 'hero' | 'enemy' }[] = [];
    private readonly profils = new Map<string, ReturnType<typeof profilsPestouille>>();
    private readonly taillesPestouille = new WeakMap<Phaser.GameObjects.Sprite, number>();
    private ciblesTerrain: { sprite: Phaser.GameObjects.Sprite; at: TilePoint; sortie?: string }[] = [];
    private village: ReturnType<GameView['dessinerVillage']> | undefined;
    /** A2 : vrai quand la caméra a dû dézoomer à un facteur non entier (exemption nommée dans le test). */
    zoomFractionnaire = false;
    /** Règle C0 : cases praticables posées sur un mur dessiné (0 attendu) ; `undefined` si la carte n'a pas de masque de sol. */
    casesHorsSol: number | undefined;
    /** Appelé à la fin de chaque rendu (la page y publie ses mesures). */
    apresRendu?: (vue: GameView) => void;
    private landmarkSprites: Phaser.GameObjects.Sprite[] = [];
    private repereSprites: { nom: string; lieu: string; sprite: Phaser.GameObjects.Sprite }[] = [];
    /** Coffres dont l'ouverture a déjà été montrée dans cette session (l'objet n'en sort qu'une fois). */
    private coffresOuverts = new Set<string>();
    private readonly tilemaps = new Map<string, Phaser.Tilemaps.Tilemap>();
    private cameraFrame: (() => void) | undefined;
    private locuteurCadre: string | undefined;
    private basDialogue = 0;
    /** Point fixe suivi par la caméra pendant un rejeu en boucle : la case d'arrivée du meneur. */
    private ancreRejeu: Phaser.GameObjects.Zone | undefined;
    private projection: ReturnType<typeof mapProjection> | undefined;
    private cible: { at: TilePoint; ok: boolean } | undefined;
    /** Repère de la case visée, dessiné par l'habillage (la vue ne dessine que des sprites). Coordonnées caméra. */
    surViseur: ((viseur: { x: number; y: number; rayon: number; ok: boolean } | undefined) => void) | undefined;
    private expiration: Phaser.Time.TimerEvent | undefined;
    reduced = false;
    afficherCollisions = false;
    /** Hauteurs (px du canevas) des bandeaux du HUD, haut et bas, marge sous les boutons comprise : mesurées par l'habillage. */
    private margesHud = { haut: 0, bas: 0 };
    private sommetCarte = 0;

    /** Diagnostic de test : où regarde la caméra, ses bornes, les marges reçues et le meneur suivi. */
    etatCamera(): { scrollY: number; zoom: number; hauteur: number; bornes: [number, number]; marges: { haut: number; bas: number }; suivi: [number, number] | null; decalage: number } {
        const c = this.cameras.main, suivi = (c as unknown as { _follow: { x: number; y: number } | null })._follow;
        return { scrollY: c.scrollY, zoom: c.zoom, hauteur: c.height, bornes: [c.getBounds().top, c.getBounds().bottom],
            marges: this.margesHud, suivi: suivi ? [suivi.x, suivi.y] : null, decalage: c.followOffset.y };
    }

    poserMarges(haut: number, bas: number, sommetCarte: number, basDialogue = 0): void {
        if (Math.abs(haut - this.margesHud.haut) < 1 && Math.abs(bas - this.margesHud.bas) < 1
            && Math.abs(sommetCarte - this.sommetCarte) < 1 && Math.abs(basDialogue - this.basDialogue) < 1) return;
        this.margesHud = { haut, bas };
        this.sommetCarte = sommetCarte;
        this.basDialogue = basDialogue;
        this.cameraFrame?.();
    }

    ennemiSous(x: number, y: number): string | undefined {
        const point = this.cameras.main.getWorldPoint(x, y);
        return this.battleSprites.find(({ team, sprite }) =>
            team === 'enemy' && sprite.getBounds().contains(point.x, point.y))?.id;
    }

    caseSous(x: number, y: number): TilePoint | null {
        const point = this.cameras.main.getWorldPoint(x, y);
        return this.projection?.cell(point.x, point.y) ?? null;
    }

    repereSous(x: number, y: number): { at: TilePoint; sortie?: string } | undefined {
        const point = this.cameras.main.getWorldPoint(x, y);
        const cible = this.ciblesTerrain.filter(({ sprite }) => sprite.getBounds().contains(point.x, point.y))
            .sort((a, b) => b.sprite.depth - a.sprite.depth)[0];
        if (!cible) return undefined;
        return cible.sortie === undefined ? { at: { ...cible.at } } : { at: { ...cible.at }, sortie: cible.sortie };
    }

    ecranDeCase(at: TilePoint): TilePoint | null {
        const projection = this.projection;
        if (!projection) return null;
        const point = projection.point(at);
        if (this.village) point[1] = (at.y + .5) * projection.cellHeight;
        const camera = this.cameras.main;
        const { x, y } = camera.matrixCombined.transformPoint(...point);
        if (x < camera.x || y < camera.y || x >= camera.x + camera.width || y >= camera.y + camera.height) return null;
        return { x, y };
    }

    marquerCase(at?: TilePoint, ok = false, pendantTrajet = false): void {
        this.expiration?.remove();
        this.expiration = undefined;
        this.cible = at && { at, ok };
        this.dessinerCible();
        if (!pendantTrajet) this.laisserCible();
    }

    laisserCible(): void {
        this.expiration?.remove();
        if (this.cible) this.expiration = this.time.delayedCall(1200, () => { this.marquerCase(); });
    }

    private dessinerCible(): void {
        const point = this.projection && this.cible && this.ecranDeCase(this.cible.at);
        if (!point || !this.projection || !this.cible) { this.surViseur?.(undefined); return; }
        const rayon = Math.min(this.projection.cellWidth, this.projection.cellHeight) * .35 * this.cameras.main.zoom;
        this.surViseur?.({ ...point, rayon, ok: this.cible.ok });
    }
    private boucleRejeu = false;

    rejouer(direction: Facing, afficher: () => void): void {
        this.facing = direction;
        this.boucleRejeu = true;
        try { afficher(); }
        finally { this.boucleRejeu = false; }
    }
    etapeTrajet = 0;
    private projectiles: ReturnType<typeof trajetSouffle>[] = [];
    private tirs: { cible: string; boule: Phaser.GameObjects.Sprite; trainee: Phaser.GameObjects.Sprite }[] = [];

    etatSouffle() { return structuredClone(this.projectiles); }

    constructor(private readonly gameData: GameData, private readonly tiled: Readonly<Record<string, object>>,
        private readonly ready: () => void,
        private readonly battleInsets: () => { top: number; bottom: number; right?: number; minEnemySize?: number; actionsTop?: number } = () => ({ top: 0, bottom: 0 })) { super('vue'); }

    preload(): void {
        this.load.image('planches-tuiles', assetUrl('cartes/tuiles.png'));
        this.load.image(SOL_VILLAGE, assetUrl('cartes/tuiles-village.png'));
        this.load.atlas(PERSONNAGES_VILLAGE, assetUrl('cartes/personnages-village.png'), assetUrl('cartes/personnages-village.json'));
        for (const { image } of decorsEnTuiles) {
            const fichier = fichierDecor(image);
            this.load.image(cleDecorVillage(fichier.slice(0, -4)), assetUrl(`cartes/village/${fichier}`));
        }
        for (const [id, map] of Object.entries(this.tiled)) this.load.tilemapTiledJSON(id, map);
        for (const { key } of atlases) if (!key.startsWith('v2-')) this.load.atlas(key, assetUrl(`${key}.webp`), assetUrl(`${key}.json`));
        for (const key of redrawn) this.load.image(key, assetUrl(`redessine/${key}.png`));
    }

    create(): void {
        // La projection Canvas conserve ses coordonnées fractionnaires, même en mode pixelArt.
        if (this.game.renderer.type === Phaser.CANVAS) this.cameras.main.setRoundPixels(false);
        for (const id of Object.keys(this.tiled)) {
            const map = this.make.tilemap({ key: id });
            if (map.getTilesetIndex(SOL_VILLAGE) < 0) map.addTilesetImage('planches', 'planches-tuiles');
            else map.addTilesetImage(SOL_VILLAGE, SOL_VILLAGE);
            map.setCollision(1, true, false, 'collisions');
            this.tilemaps.set(id, map);
        }
        const tuile = this.textures.get('planches-tuiles');
        const planche = tuile.get('__BASE');
        // Le premier cadre nommé reste la planche entière pour les tilesets Phaser.
        tuile.add('planches', 0, 0, 0, planche.width, planche.height);
        this.preparerTexturesCollisions();
        for (const atlas of atlases) {
            if (!atlas.key.startsWith('v2-')) this.profils.set(atlas.key, profilsPestouille(this.textures, atlas));
            if (this.textures.exists(atlas.key)) {
                const sheet = this.textures.get(atlas.key);
                for (const id of sheet.getFrameNames()) {
                    const frame = sheet.get(id);
                    frame.customPivot = true;
                    frame.pivotX = atlas.pivot.x;
                    frame.pivotY = atlas.pivot.y;
                }
            }
            for (const [tag, animation] of Object.entries(animationsHabitant(atlas.key) ?? atlas.tags)) {
                const key = `${atlas.key}/${tag}`;
                const frames = animation.frames.map((frame, index) => ({ key: atlas.key, frame, duration: animation.durations[index] ?? 100 }));
                const duration = animation.durations.reduce((sum, ms) => sum + ms, 0);
                if (!atlas.key.startsWith('v2-')) this.anims.create({ key, frames, duration, repeat: -1 });
                const reduits = frames.map(f => ({ ...f, key: PERSONNAGES_VILLAGE, frame: cadrePersonnageVillage(f.frame, atlas.key) }));
                if (reduits.length && reduits.every(f => this.textures.get(f.key).has(f.frame))) {
                    this.anims.create({ key: `village/${key}`, frames: reduits, duration, repeat: -1 });
                }
            }
        }
        const resize = (): void => { this.cameraFrame?.(); };
        this.scale.on(Phaser.Scale.Events.RESIZE, resize);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.scale.off(Phaser.Scale.Events.RESIZE, resize);
        });
        this.events.on(Phaser.Scenes.Events.POST_UPDATE, () => this.placerOmbres());
        this.ready();
    }

    private preparerTexturesCollisions(): void {
        if (!this.afficherCollisions) return;
        // Le moteur Canvas dessine directement les pixels de la texture.
        if (this.game.renderer.type === Phaser.CANVAS) {
            this.textures.createCanvas('collision-mur', 1, 1)!.setPixel(0, 0, 255, 0, 0);
            this.textures.createCanvas('collision-porte', 1, 1)!.setPixel(0, 0, 0, 255, 0);
        } else {
            this.textures.get('__WHITE').add('collision-pixel', 0, 0, 0, 1, 1);
        }
    }

    pixelsVillage() {
        const village = this.village;
        if (!village) return [];
        const camera = this.cameras.main;
        const tiles = village.sol.cull(camera).map(tile => ({
            id: `${tile.x},${tile.y}`, genre: 'sol', gid: tile.index,
            textureWidth: tile.width, textureHeight: tile.height,
            ...this.boiteCanevas({ x: tile.pixelX, y: tile.pixelY, width: tile.width * village.sol.scaleX, height: tile.height * village.sol.scaleY })
        }));
        const sprites = [
            ...village.pleins.map(({ id, sprite }) => ({ id, sprite, genre: 'objet' })),
            ...village.habitants.map(({ id, sprite }) => ({ id, sprite, genre: 'personnage' })),
            ...Array.from(this.partySprites, ([id, sprite]) => ({ id, sprite, genre: 'personnage' }))
        ].filter(({ sprite }) => this.spriteCamera(sprite)).map(({ id, sprite, genre }) => ({
            id, genre, textureWidth: sprite.frame.realWidth, textureHeight: sprite.frame.realHeight,
            ...this.boiteCanevas(sprite.getBounds())
        }));
        return [...tiles, ...sprites];
    }

    private spriteCamera(sprite: Phaser.GameObjects.Sprite): boolean {
        const camera = this.cameras.main;
        return sprite.visible && sprite.willRender(camera)
            && Phaser.Geom.Intersects.RectangleToRectangle(sprite.getBounds(), camera.worldView);
    }

    private piedVillage: [number, number] = [0, 0];

    private orienterHabitants(pas = false): void {
        const [departX, departY] = this.piedVillage;
        for (const { id, sprite, locuteur } of this.village?.habitants ?? []) {
            const atlas = `v2-pnj-${id}`;
            if (!animationsHabitant(atlas)) continue;
            const dialogue = !!locuteur && locuteur === this.locuteurCadre;
            const pose = poseHabitant(departX - sprite.x, Math.round(departY) - sprite.y, dialogue, this.reduced);
            const prefixe = `village/${atlas}/${id}/`;
            const repos = prefixe + pose.repos;
            sprite.anims.chain();
            if (this.reduced) sprite.stop().setFrame(this.anims.get(repos)!.frames[0]!.textureFrame);
            else if (pas && pose.pas) {
                sprite.play({ key: prefixe + pose.pas, repeat: 0, duration: 360 }).chain(repos);
            } else sprite.play(repos, true);
        }
    }

    cadrerLocuteurVillage(locuteur?: string): void {
        if (locuteur === this.locuteurCadre) return;
        this.locuteurCadre = locuteur;
        if (this.village) {
            this.orienterHabitants();
            this.cameraFrame?.();
        }
    }

    habitantsVillage(): string[] {
        return this.village?.habitants.flatMap(({ locuteur, sprite }) => locuteur && sprite.visible ? [locuteur] : []) ?? [];
    }

    locuteursVillage(): string[] {
        return this.village?.habitants.flatMap(({ locuteur, sprite }) => locuteur && this.spriteCamera(sprite) ? [locuteur] : []) ?? [];
    }

    locuteurDansLaVue(locuteur: string) {
        const sprite = this.village?.habitants.find(habitant => habitant.locuteur === locuteur && habitant.sprite.visible)?.sprite;
        if (!sprite) return null;
        const champ = this.cameras.main.worldView;
        const { x, y, width, height } = sprite.getBounds();
        const ancrage = { x: sprite.x, y: sprite.y };
        return {
            locuteur, ancrage, dansLaVue: champ.contains(ancrage.x, ancrage.y),
            vue: { x: champ.x, y: champ.y, width: champ.width, height: champ.height },
            boite: { x, y, width, height }
        };
    }

    textureExiste(cle: string): boolean {
        return this.textures.exists(cle);
    }

    tuilesTemple(): { x: number; y: number; cle: string }[] {
        return (this.children.getAll('type', 'Image') as Phaser.GameObjects.Image[]).flatMap(image =>
            (image.depth === -2 || image.depth === -1.5) && image.willRender(this.cameras.main)
                ? [{ x: image.x, y: image.y, cle: image.texture.key }] : []);
    }

    visibleSprites(): { cle: string; miroir: boolean }[] {
        return this.children.list.flatMap(child => {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !child.visible || child.alpha === 0) return [];
            return [{ cle: child.frame.name === '__BASE' ? child.texture.key : child.frame.name, miroir: child.flipX }];
        });
    }

    visibleFrames(instantane = false): string[] {
        const camera = this.cameras.main;
        return this.children.list.flatMap(child => {
            if (!(child instanceof Phaser.GameObjects.Sprite) || !child.visible || !child.willRender(camera)
                || !Phaser.Geom.Intersects.RectangleToRectangle(child.getBounds(), camera.worldView)) return [];
            return cadresAnimation(child, redrawn, instantane);
        });
    }

    cameraPosition(): { x: number; y: number; zoom: number } {
        const { scrollX, scrollY, zoom } = this.cameras.main;
        return { x: scrollX, y: scrollY, zoom };
    }

    private boiteCanevas(box: { x: number; y: number; width: number; height: number }) {
        const matrice = this.cameras.main.matrixCombined;
        const hautGauche = matrice.transformPoint(box.x, box.y);
        const basDroite = matrice.transformPoint(box.x + box.width, box.y + box.height);
        return { x: hautGauche.x, y: hautGauche.y, width: basDroite.x - hautGauche.x, height: basDroite.y - hautGauche.y };
    }

    /** Bas, dans le canevas, du décor dessiné du village (carte et forêt du sud) ; null hors du village. */
    basDecorSudCanevas(): number | null {
        if (!this.village || !this.village.sol.visible || !this.projection) return null;
        return this.boiteCanevas({ x: 0, y: this.village.basDessine(), width: 0, height: 0 }).y;
    }

    grilleCanevas() {
        const projection = this.projection;
        if (!projection) return null;
        return this.boiteCanevas({ x: projection.bounds.left, y: projection.bounds.top,
            width: projection.cellWidth, height: projection.cellHeight });
    }

    echellesCanevas() {
        return this.children.list.flatMap(sprite => {
            // Images v2 et fonds (A2 : un fond s'affiche à un facteur entier).
            if (!(sprite instanceof Phaser.GameObjects.Sprite) || !sprite.visible
                || !(sprite.texture.key.startsWith('v2-') || sprite.texture.key.endsWith('-fonds'))) return [];
            const { width, height } = this.boiteCanevas(sprite.getBounds());
            return [{ cle: sprite.frame.name, atlas: sprite.texture.key, largeur: width,
                x: width / sprite.frame.realWidth, y: height / sprite.frame.realHeight }];
        });
    }

    spriteBoxes() {
        const camera = this.cameras.main;
        const units = this.battleSprites.length ? this.battleSprites
            : Array.from(this.partySprites, ([id, sprite]) => ({ id, sprite, team: 'hero' as const })).filter(u => u.sprite.visible);
        const bounds = (box: Phaser.Geom.Rectangle) => this.boiteCanevas(box);
        const unitSprites = new Set(units.map(({ sprite }) => sprite));
        return {
            width: this.scale.gameSize.width, height: this.scale.gameSize.height,
            units: units.map(({ id, sprite, team }) => ({
                id, team, cadre: sprite.frame.name, atlas: sprite.texture.key, miroir: sprite.flipX,
                ...bounds(this.emplacement(sprite)), affiche: bounds(sprite.getBounds())
            })),
            projectiles: this.tirs.map(({ cible, boule, trainee }) => ({
                cible, boule: bounds(boule.getBounds()), trainee: bounds(trainee.getBounds()), angle: trainee.rotation
            })),
            landmarks: this.landmarkSprites.map(sprite => bounds(sprite.getBounds())),
            reperes: this.repereSprites.filter(({ sprite }) => sprite.active && sprite.visible)
                .map(({ nom, lieu, sprite }) => ({ nom, lieu, ...bounds(sprite.getBounds()) })),
            groupe: this.casesGroupe,
            devant: this.caseDevant && this.boiteCanevas(this.caseDevant),
            decor: this.children.list.flatMap(child => {
                if (!(child instanceof Phaser.GameObjects.Sprite) || !child.visible || !child.willRender(camera)
                    || child.depth < 0 || unitSprites.has(child)) return [];
                return [bounds(child.getBounds())];
            })
        };
    }

    // L’emplacement réservé reste stable pendant les changements de texture.
    private emplacement(sprite: Phaser.GameObjects.Sprite): Phaser.Geom.Rectangle {
        const taille = this.taillesPestouille.get(sprite);
        if (taille === undefined) return sprite.getBounds();
        const { realWidth, realHeight } = sprite.frame;
        const scale = taille / Math.max(realWidth, realHeight);
        const width = scale * realWidth, height = scale * realHeight;
        return new Phaser.Geom.Rectangle(sprite.x - width / 2, sprite.y - height, width, height);
    }

    private tailleHeros(sprite: Phaser.GameObjects.Sprite, taille: number, pestouille: boolean, maximum = Infinity): void {
        const profil = pestouille ? this.profils.get(sprite.texture.key)?.get(sprite.frame.name) : undefined;
        if (profil) {
            this.taillesPestouille.set(sprite, taille);
            ajusterPestouille(sprite, taille, profil, maximum);
        } else {
            sprite.setScale(Math.min(maximum, taille / Math.max(sprite.frame.realWidth, sprite.frame.realHeight)));
        }
    }

    private suivreAnimation(sprite: Phaser.GameObjects.Sprite, update: () => void): void {
        const { ANIMATION_START, ANIMATION_UPDATE, ANIMATION_RESTART } = Phaser.Animations.Events;
        sprite.on(ANIMATION_START, update).on(ANIMATION_UPDATE, update).on(ANIMATION_RESTART, update);
    }

    private sprite(name: string, x: number, y: number, size: number, sheet?: string): Phaser.GameObjects.Sprite {
        const { key, frame, atlas } = texture(name, sheet);
        const sprite = this.add.sprite(x, y, key, frame);
        const pivot = atlas?.pivot ?? { x: 0.5, y: 1 };
        return sprite.setOrigin(pivot.x, pivot.y).setScale(size / Math.max(sprite.width, sprite.height));
    }

    /** Pixels CSS par pixel de jeu, ou 1 si les dimensions sont indisponibles. */
    private cssParPixel(): number {
        const taille = (this.scale as Partial<Phaser.Scale.ScaleManager> | undefined)?.gameSize;
        const canevas = (this.game as Partial<Phaser.Game> | undefined)?.canvas?.getBoundingClientRect();
        if (!taille?.width || !taille.height || !canevas) return 1;
        return Math.max(canevas.width / taille.width, canevas.height / taille.height) || 1;
    }

    /** A2 : un fond qui couvre l'écran s'affiche à un facteur entier (px CSS par px de l'atlas), arrondi au-dessus. */
    private fondEntier(fond: Phaser.GameObjects.Sprite, zoom: number): void {
        const base = coverZoom(WIDTH, HEIGHT, fond.frame.realWidth, fond.frame.realHeight);
        const css = this.cssParPixel();
        this.zoomFractionnaire = false;
        fond.setScale(Math.max(1, Math.ceil(base * zoom * css - 1e-3)) / (zoom * css));
    }

    private backdrop(name: string): Phaser.GameObjects.Sprite {
        const { key, frame } = texture(name);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5);
        return image.setScale(coverZoom(WIDTH, HEIGHT, image.width, image.height));
    }

    private readonly ombres = new Map<Phaser.GameObjects.Sprite, Phaser.GameObjects.Ellipse>();

    private placerOmbres(): void {
        const poser = (sprite: Phaser.GameObjects.Sprite) => {
            let ombre = this.ombres.get(sprite);
            if (!ombre) {
                ombre = this.add.ellipse(0, 0, 32, 8, 0x24182a, .32);
                this.ombres.set(sprite, ombre);
            }
            const taille = ombreAuSol(sprite.displayWidth, sprite.displayHeight);
            // Sur la carte la profondeur suit le sol, même au sommet du pas.
            const pied = this.battleSprites.length === 0 ? sprite.depth
                : sprite.originY >= .9 ? sprite.y : sprite.y + sprite.displayHeight * (1 - sprite.originY);
            ombre.setVisible(sprite.visible).setPosition(sprite.x, pied - taille.hauteur / 4)
                .setDisplaySize(taille.largeur, taille.hauteur);
            if (ombre.depth !== sprite.depth - .1) ombre.setDepth(sprite.depth - .1);
        };
        for (const sprite of this.partySprites.values()) poser(sprite);
        for (const { sprite } of this.village?.habitants ?? []) poser(sprite);
        for (const { sprite } of this.battleSprites) poser(sprite);
    }

    private afficherImpacts(bilans: ReturnType<typeof impacts>, avant: Map<string, { x: number; y: number }>): void {
        const camera = this.cameras.main;
        const pixel = 1 / (camera.zoom * this.cssParPixel());
        for (const [id, { degats, soin, objet }] of bilans) {
            const cible = this.battleSprites.find(unite => unite.id === id)?.sprite;
            const ancien = avant.get(id);
            const centre = cible?.getCenter() ?? (ancien && camera.getWorldPoint(ancien.x, ancien.y));
            if (!centre) continue;
            const lignes = [
                ...(degats !== undefined ? [{ texte: `−${degats}`, couleur: '#fff0c8', icone: undefined }] : []),
                ...(soin !== undefined ? [{ texte: `+${soin}`, couleur: '#8affaa', icone: objet }] : [])
            ];
            lignes.forEach(({ texte, couleur, icone }, i) => {
                const x = centre.x + (icone ? 10 * pixel : 0);
                const y = centre.y + (i - (lignes.length - 1) / 2) * 24 * pixel;
                const nombre = this.add.text(x, y, texte, {
                    fontFamily: 'Nunito, sans-serif', fontStyle: 'bold', fontSize: '40px',
                    color: couleur, stroke: '#131f33', strokeThickness: 8
                }).setOrigin(.5).setScale(pixel / 2).setDepth(5);
                const signes = [nombre, ...(icone ? [this.sprite(itemArt(icone),
                    x - nombre.displayWidth / 2 - 11 * pixel, y, 20 * pixel).setOrigin(.5).setDepth(5)] : [])];
                const retirer = () => { for (const signe of signes) signe.destroy(); };
                if (this.reduced) this.time.delayedCall(1000, retirer);
                else this.tweens.add({ targets: signes, y: y - 16 * pixel, duration: 900, ease: 'Sine.Out',
                    alpha: { from: 1, to: 0, delay: 600, duration: 300 }, onComplete: retirer });
            });
        }
    }

    render(s: GameState | undefined, action?: GameAction, events: readonly BattleEvent[] = [], vol?: { fige: boolean; impact: () => void; survivants?: readonly string[] }): void {
        // La sortie du titre change la hauteur du parent sans événement de redimensionnement de la fenêtre.
        this.cameraFrame = undefined;
        this.projection = undefined;
        this.surViseur?.(undefined);
        const sceneAvant = this.battleSprites.length ? 'combat' : this.previousPosition?.mapId;
        const bilans = impacts(vol ? [] : events, action);
        // Un adversaire vaincu disparaît de la formation. Conserver son dernier centre à l’écran.
        const centres = new Map<string, { x: number; y: number }>();
        for (const { id, sprite } of this.battleSprites) {
            if (!bilans.has(id)) continue;
            const { x, y } = sprite.getCenter();
            centres.set(id, this.cameras.main.matrixCombined.transformPoint(x, y));
        }
        this.ombres.clear();
        this.battleSprites = [];
        this.projectiles = [];
        this.tirs = [];
        this.landmarkSprites = [];
        this.repereSprites = [];
        this.ciblesTerrain = [];
        if (this.scale.getParentBounds()) this.scale.refresh();
        const current = s && gridPosition(s, this.gameData);
        if (action?.type === 'walk' || action?.type === 'push') {
            this.facing = facingAfterStep(this.facing, this.previousPosition, current);
        }
        const position = s?.battle ? undefined : current;
        const sameMap = position && position.mapId === this.previousPosition?.mapId;
        if (!position || !sameMap) this.tracesMeneur = [];
        else if (this.previousPosition && !samePoint(this.previousPosition.at, position.at)) {
            this.tracesMeneur = [this.previousPosition.at, ...this.tracesMeneur].slice(0, 32);
        }
        this.casesGroupe = [];
        this.caseDevant = undefined;
        const party = new Set(sameMap ? s?.party.map(member => member.id) : []);
        for (const id of this.partySprites.keys()) {
            if (!party.has(id)) this.partySprites.delete(id);
        }
        if (!sameMap || this.village?.reduced !== this.reduced) this.village = undefined;
        if (this.reduced) this.partySprites.clear();
        const retained = new Set<Phaser.GameObjects.GameObject>([...this.partySprites.values(), ...this.village?.objets ?? []]);
        const camera = this.cameras.main;
        camera.stopFollow().removeBounds();
        if (this.previousPosition?.mapId === carteVillageId && position?.mapId !== carteVillageId) {
            camera.setRoundPixels(this.game.renderer.type === Phaser.WEBGL)
                .setViewport(0, 0, this.scale.gameSize.width, this.scale.gameSize.height);
        }
        this.tweens.killAll();
        for (const child of [...this.children.list]) {
            if (!retained.has(child)) {
                // Le calque de la carte reste disponible après un aller-retour vers une autre région.
                if (child instanceof Phaser.Tilemaps.TilemapLayer) child.destroy(false);
                else child.destroy();
            }
        }
        if (!s) {
            const fond = this.backdrop(backgrounds.village);
            this.cameraFrame = () => {
                const camera = this.cameras.main;
                camera.setZoom(coverZoom(camera.width, camera.height, WIDTH, HEIGHT)).centerOn(WIDTH / 2, HEIGHT / 2);
                this.fondEntier(fond, camera.zoom);
            };
        }
        else if (s.battle) {
            // Le tour a déjà été animé pendant le vol. Conserver les commandes pour identifier les objets.
            const p = this.gameData.presentation;
            const apresSouffle = !vol && p && ciblesSouffle(action, events, p.leader, p.breath).length > 0;
            this.battle(s, apresSouffle ? undefined : action, events, vol);
        }
        else if (position) this.world(s, position, action);
        this.cameraFrame?.();
        this.cameras.main.preRender();
        const fondu = dureeFondu(sceneAvant, s?.battle ? 'combat' : position?.mapId, this.reduced);
        if (this.reduced) camera.fadeEffect.reset();
        else if (fondu) camera.fadeIn(fondu, 19, 31, 51);
        if (bilans.size) this.afficherImpacts(bilans, centres);
        if (!sameMap) this.marquerCase();
        else this.dessinerCible();
        this.previousPosition = position;
        this.previousNode = s?.node;
        if (!position || s?.battle) this.casesHorsSol = undefined;
        this.apresRendu?.(this);
    }

    private world(s: GameState, position: GridPosition, action?: GameAction): void {
        const region = regionOf(s.node);
        const poses = region === 'temple' ? posesSecondaires.temple : region === 'forest' ? posesSecondaires.forest : posesSecondaires.village;
        const map = this.gameData.maps?.[position.mapId];
        const tiled = this.tilemaps.get(position.mapId);
        if (!map || !tiled) return;
        const auVillage = position.mapId === this.gameData.mapLocations?.['village.place']?.mapId;
        if (auVillage) {
            this.mondeVillage(s, map, tiled, position, action);
            return;
        }
        // Intérieur du temple : plan vu de dessus en tuiles (décision David 26/11, bouton) ; la façade peinte est le parvis.
        this.casesHorsSol = undefined;
        const projection = CARTES_EN_TUILES.has(position.mapId) ? this.dessinerTuiles(map, tiled) : this.dessinerFond(region, tiled, map);
        this.projection = projection;
        const { point, cellWidth, cellHeight, bounds } = projection;
        const markers = tiled.getObjectLayer('reperes')?.objects ?? [];
        for (const marker of markers) {
            if (marker.type !== 'lieu' && marker.type !== 'sortie') continue;
            const at = { x: (marker.x ?? 0) / tiled.tileWidth, y: (marker.y ?? 0) / tiled.tileHeight };
            if (tiled.getTileAt(at.x, at.y, false, 'collisions')?.collides) continue;
            const [x, y] = point(at);
            if (marker.type === 'sortie') {
                const exit = map.exits.find(candidate => candidate.id === marker.name);
                if (exit && exitDestination(this.gameData, map.id, exit)) {
                    const partagee = gridNode(this.gameData, map.id, at) !== undefined;
                    const sprite = this.sprite('teleporteur', partagee ? x + cellWidth * .45 : x,
                        partagee ? y + 15 : y, partagee ? 28 : 38).setDepth(y + 1);
                    this.ciblesTerrain.push({ sprite, at, sortie: exit.id });
                }
                continue;
            }
            const node = marker.name;
            const active = !s.cleared.includes(node);
            const event = this.gameData.nodes[node]?.event;
            const encounter = encounterAt(s, this.gameData, node);
            const placement = encounter === undefined ? undefined : markers.find(candidate =>
                candidate.type === 'rencontre' && candidate.name === encounter && candidate.x === marker.x && candidate.y === marker.y);
            const foe = !placement || encounter === undefined ? undefined : encounter === this.gameData.boss.unit.definitionId
                ? encounter : this.gameData.encounters[encounter]?.foes[0]?.definitionId;
            // Coffre (26/11) : il reste à sa place une fois ouvert, et l'objet en sort sous les yeux du joueur. Énigme : ses
            // repères (leviers, interrupteur, bloc, plaque) restent dans la salle ; seule l'énigme en cours les redessine.
            if (!foe && event?.kind === 'puzzle' && node === s.node && s.puzzle) continue;
            const ouverture = !foe && event?.kind === 'chest' && !active && node === s.node && action !== undefined
                && !this.coffresOuverts.has(node) ? itemArt(event.item) : undefined;
            if (!foe && event?.kind === 'chest' && !active) this.coffresOuverts.add(node);
            const art = foe ? [foeArt(foe)] : landmarks[node] ?? [];
            const decalage = foe ? undefined : decalageRepere[node];
            const [ax, ay] = decalage ? point({ x: at.x + decalage.x, y: at.y + decalage.y }) : [x, y];
            // Lieu fermé (25/11) : la grille seule, à la place de ses repères ; posée par-dessus, elle les empilait.
            if (art.length && !canEnter(this.gameData.world, node, s.flags)) {
                const sprite = this.sprite('grille', ax, ay + 2, 42).setDepth(ay + 2);
                this.ciblesTerrain.push({ sprite, at });
                this.repereSprites.push({ nom: 'grille', lieu: node, sprite });
                continue;
            }
            art.forEach((name, i) => {
                const sprite = this.sprite(name, ax + (i - (art.length - 1) / 2) * 18, ay, foe ? 54 : 42).setDepth(ay);
                this.ciblesTerrain.push({ sprite, at });
                if (name.startsWith('pnj-') || name.startsWith('cristal')) this.landmarkSprites.push(sprite);
                if (!foe) this.repereSprites.push({ nom: name, lieu: node, sprite });
            });
            const coffre = this.repereSprites.at(-1);
            if (ouverture && coffre?.lieu === node) this.ouvrirCoffre(ouverture, coffre.sprite);
        }

        // Carte éditée : les murs absents de l'illustration sont dessinés (bloc de pierre des planches). Hors du village,
        // l'illustration montre déjà les murs d'origine : seuls les murs ajoutés sont affichés.
        for (const mur of tiled.getObjectLayer('obstacles')?.objects ?? []) {
            const ajoute = (mur.properties as { name: string; value: unknown }[] | undefined)?.find(p => p.name === 'ajoute')?.value !== false;
            if (!ajoute) continue;
            const [mx, my] = point({ x: (mur.x ?? 0) / tiled.tileWidth, y: (mur.y ?? 0) / tiled.tileHeight });
            this.sprite('bloc-pierre', mx, my + cellHeight * 0.15, Math.min(cellWidth, cellHeight) * 1.05).setDepth(my);
        }
        if (this.afficherCollisions) {
            const portes = map.exits.map(exit => exit.at);
            this.dessinerCollisions(map.terrain, portes, projection);
        }
        if (s.puzzle) this.puzzle(s, point, Math.min(cellWidth, cellHeight));
        const [x, y] = point(position.at);
        const plaza = gridNode(this.gameData, map.id, position.at) === 'village.place';
        // Quand le fond doit être agrandi pour couvrir un écran étroit, la rangée du groupe se resserre pour tenir
        // entière dans la largeur (16 px de marge) ; elle n'est jamais plus grande qu'à l'échelle de référence.
        const camera = this.cameras.main;
        const couvrir = coverZoom(camera.width, camera.height, bounds.width, bounds.height);
        const membres = Math.max(1, s.party.length);
        const heroSize = Math.min(WORLD_HERO_SIZE, ((camera.width - 16) / couvrir - 6 * (membres - 1)) / membres);
        // Le village v2 trie la rangée et les décors sur la ligne de leurs pieds.
        const rowY = plaza ? y + heroSize + 10 : y + 3;
        if (s.party.length === 1 && s.node === this.gameData.world.start) {
            const guide = currentDialogue(s, this.gameData).event;
            const opening = this.gameData.nodes[this.gameData.world.start]?.event;
            if (guide?.kind === 'talk' && opening?.kind === 'talk' && guide.speaker === opening.speaker) {
                this.sprite('eglantine-terrain', x - 42, rowY - 6, 44).setDepth(rowY - 6);
            }
        }
        const previous = this.previousPosition;
        const moving = previous?.mapId === map.id && !samePoint(previous.at, position.at);
        // Dans la forêt : file en serpent (25/11). Pestouille en tête, puis Lila, Borin et Nox, dans cet ordre fixe, sur la
        // trace de ses pas (cases libres et voisines) ; chacun au plus près derrière le précédent sans le toucher.
        const meneurId = this.gameData.presentation?.leader ?? s.party[0]?.id;
        const ordre = [...s.party].sort((a, b) => Number(b.id === meneurId) - Number(a.id === meneurId));
        const trace = plaza || region !== 'forest' ? undefined
            : traceDuGroupe(map.terrain, position.at, this.facing, this.tracesMeneur);
        const pied = (at: TilePoint): [number, number] => { const [px, py] = point(at); return [px, py + 3]; };
        const traceEnPixels = trace?.map(pied) ?? [];
        // Boîte affichée de chaque héros autour de ses pieds : Pestouille est dessiné plus haut que les autres.
        const boites = ordre.map(member => {
            const hauteur = member.id === meneurId ? 1.32 * heroSize : heroSize;
            return { x: -heroSize / 2, y: -hauteur, width: heroSize, height: hauteur };
        });
        // Pendant un pas, Pestouille glisse de sa case précédente (trace[1]) à la sienne ; les suiveurs sont replacés à
        // chaque image sur la trace, depuis la position de Pestouille à cet instant.
        let dernierInstant = NaN, dernierePlace: ReturnType<typeof placerSurTrace> = [];
        const placesA = (instant: number): ReturnType<typeof placerSurTrace> => {
            if (instant === dernierInstant) return dernierePlace;
            const [ax, ay] = traceEnPixels[1] && moving ? traceEnPixels[1] : traceEnPixels[0]!, [bx, by] = traceEnPixels[0]!;
            dernierInstant = instant;
            dernierePlace = placerSurTrace([[ax + (bx - ax) * instant, ay + (by - ay) * instant], ...traceEnPixels.slice(1)], boites);
            return dernierePlace;
        };
        const places = trace ? placesA(1) : undefined;
        const placeDe = (index: number) => places?.[ordre.indexOf(s.party[index]!)];
        // Boîte qui contient toute la file et la case devant Pestouille : la caméra la cadre (25/11).
        const devant: Record<Facing, readonly [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
        const [fdx, fdy] = devant[this.facing];
        const [devantX, devantY] = point({ x: position.at.x + fdx, y: position.at.y + fdy });
        // La caméra suit Pestouille pendant son pas : elle peut avoir jusqu'à une case de retard. La zone gardée à l'écran
        // va donc de la case devant lui à la suivante, pour que la case devant ne sorte jamais du champ.
        const [loinX, loinY] = point({ x: position.at.x + 2 * fdx, y: position.at.y + 2 * fdy });
        const zoneDevant = { gauche: Math.min(devantX, loinX) - cellWidth / 2, droite: Math.max(devantX, loinX) + cellWidth / 2,
            haut: Math.min(devantY, loinY) - cellHeight / 2, bas: Math.max(devantY, loinY) + cellHeight / 2 };
        this.caseDevant = places ? { x: devantX - cellWidth / 2, y: devantY - cellHeight / 2, width: cellWidth, height: cellHeight } : undefined;
        // Le repère du lieu où se tient Pestouille (le cristal de la source) est cadré lui aussi (E1312).
        const ici = this.repereSprites.filter(({ lieu }) => lieu === s.node).map(({ sprite }) => sprite.getBounds());
        const cadreFile = places ? {
            gauche: Math.min(zoneDevant.gauche, ...places.map((p, i) => p.x + boites[i]!.x), ...ici.map(r => r.left)),
            droite: Math.max(zoneDevant.droite, ...places.map((p, i) => p.x + boites[i]!.x + boites[i]!.width), ...ici.map(r => r.right)),
            haut: Math.min(zoneDevant.haut, ...places.map((p, i) => p.y + boites[i]!.y), ...ici.map(r => r.top)),
            bas: Math.max(zoneDevant.bas, ...places.map(p => p.y), ...ici.map(r => r.bottom))
        } : undefined;
        // Hauteur à tenir : la file entière et la case devant Pestouille.
        const hauteurFile = cadreFile ? cadreFile.bas - cadreFile.haut : 0;
        // Énigme de blocs (captures du 28/11) : tant que l'incrustation est affichée, résolue ou non, le groupe se replie sur
        // le meneur. Seul Pestouille est affiché, les pieds au centre de la case de l'énigme, à l'échelle de l'exploration ;
        // les suiveurs reviennent hors de la salle.
        const enigme = s.puzzle?.kind === 'blocks' ? s.puzzle : undefined;
        const ancre = enigme && this.gameData.mapLocations?.[s.node]?.at;
        const surCase = enigme && ancre ? (() => {
            const [cx, cy] = point(blockTile(ancre, ...enigme.player));
            return { x: cx, y: cy - 0.35 * cellHeight };
        })() : undefined;
        const formation =
            // En file, la largeur à tenir est celle de la file et de la case devant Pestouille.
            cadreFile ? { width: cadreFile.droite - cadreFile.gauche, x: (index: number) => placeDe(index)!.x }
            : surCase ? { width: heroSize, x: () => surCase.x }
            : explorationFormation(x, s.party.length, bounds, heroSize);
        if (trace && places) {
            this.casesGroupe = s.party.map((member, index) => {
                // Case de la trace la plus proche du membre, sur son segment.
                const p = placeDe(index)!, a = trace[p.segment]!, b = trace[p.segment + 1] ?? a, [px, py] = pied(a), [qx, qy] = pied(b);
                const at = Math.hypot(p.x - px, p.y - py) <= Math.hypot(p.x - qx, p.y - qy) ? a : b;
                return { id: member.id, at, muree: map.terrain[at.y]?.[at.x] === '#' };
            });
        }
        const dimensionner = (sprite: Phaser.GameObjects.Sprite, meneur: boolean): void => {
            this.tailleHeros(sprite, heroSize, meneur);
            // Les cadres directionnels peuvent déborder de la case réservée de la rangée.
            if (sprite.displayWidth > heroSize) sprite.displayWidth = heroSize;
        };
        const arrivees = new Map<Phaser.GameObjects.Sprite, { x: number; y: number }>();
        s.party.forEach((member, index) => {
            const place = placeDe(index);
            const targetX = formation.x(index), targetY = place ? place.y : surCase?.y ?? rowY;
            const art = heroArt(member.id);
            const pose = member.id === this.gameData.presentation?.leader ? pestouillePose(this.facing, 'idle') : undefined;
            let hero = this.partySprites.get(member.id);
            if (!hero) {
                const name = pose?.frame.slice('sprite-'.length) ?? art?.profile ?? foeArt(member.definitionId);
                hero = this.sprite(name, targetX, targetY, heroSize);
                const sprite = hero;
                this.suivreAnimation(sprite, () => { dimensionner(sprite, Boolean(pose)); });
                this.partySprites.set(member.id, hero);
            }
            const sprite = hero.setDepth(targetY).setVisible(!surCase || member.id === meneurId);
            arrivees.set(sprite, { x: targetX, y: targetY });
            dimensionner(sprite, Boolean(pose));
            if (pose) sprite.setFlipX(pose.flip);
            const idle = region === 'temple'
                ? reposDirectionnel[member.id]?.[this.facing] ?? pose?.animation ?? art?.idle
                : pose?.animation ?? art?.idle;
            if (moving && !this.reduced) {
                if (!pose && position.at.x !== previous.at.x) sprite.setFlipX(position.at.x < previous.at.x);
                const horizontal = this.facing === 'east' || this.facing === 'west';
                const walk = !pose ? art?.walk : this.etapeTrajet > 0 && horizontal
                    ? (this.etapeTrajet < 3 ? poses.trajet : poses.course) : pestouillePose(this.facing, 'walk').animation;
                if (walk) sprite.play(walk, true);
                const { x: startX, y: startY } = sprite;
                const boucleRejeu = this.boucleRejeu;
                this.tweens.addCounter({
                    from: 0, to: 1, duration: STEP_MS, ease: 'Sine.InOut', repeat: boucleRejeu ? -1 : 0,
                    onUpdate: tween => {
                        const progress = tween.getValue() ?? 1;
                        const lift = Math.sin(Math.PI * progress) * 3;
                        // En file, chacun suit la trace (aucun ne coupe un coin ni ne traverse un autre héros).
                        const surTrace = place && trace ? placesA(progress)[ordre.indexOf(member)] : undefined;
                        const base = surTrace ? surTrace.y : Phaser.Math.Linear(startY, targetY, progress);
                        sprite.setPosition(surTrace ? surTrace.x : Phaser.Math.Linear(startX, targetX, progress), base - lift).setDepth(base);
                    },
                    onComplete: () => { if (idle && !boucleRejeu) sprite.play(idle, true); }
                });
            } else {
                sprite.setPosition(targetX, targetY);
                if (idle && !this.reduced) sprite.play(idle, true);
            }
            if (pose && !this.reduced) {
                if (action?.type === 'battle' && s.finished) sprite.play(pestouillePose(this.facing, 'victory').animation);
                if (action?.type === 'rest') sprite.play(poses.repos);
                if (action?.type === 'use_exit') {
                    if (!this.boucleRejeu) sprite.once('animationcomplete', () => { if (idle) sprite.play(idle); });
                    const departVillage = this.previousNode && regionOf(this.previousNode) === 'village';
                    sprite.play({ key: departVillage ? posesSecondaires.village.envol : poses.envol, repeat: this.boucleRejeu ? -1 : 0 });
                }
            }
        });
        const leader = this.partySprites.get(this.gameData.presentation?.leader ?? s.party[0]?.id ?? '') ?? this.partySprites.values().next().value;
        if (!leader) return;
        // Rejeu en boucle (marche, trajet, course : le pas se rejoue sans fin pour la revue) : la caméra suit la case
        // d'arrivée du meneur, pas sa silhouette, sinon tout le décor oscille avec le pas (30 à 45 px en 1280×800 sur
        // ouverture-coffre, 26/11). En jeu, le pas ne se joue qu'une fois et la caméra suit le meneur comme avant.
        const arrivee = this.boucleRejeu ? arrivees.get(leader) : undefined;
        const suivi: Phaser.GameObjects.Components.Transform = arrivee
            ? (this.ancreRejeu = (this.ancreRejeu?.active ? this.ancreRejeu : this.add.zone(0, 0, 1, 1)).setPosition(arrivee.x, arrivee.y))
            : leader;
        // En file (hors du village), la caméra vise Pestouille : ce qui est devant lui reste à l'écran, les suiveurs derrière.
        const groupCenter = places ? formation.x(s.party.findIndex(member => this.partySprites.get(member.id) === leader)) : (formation.x(0) + formation.x(s.party.length - 1)) / 2;
        const followingOffset = formation.x(s.party.findIndex(member => this.partySprites.get(member.id) === leader)) - groupCenter;
        this.cameraFrame = () => {
            const camera = this.cameras.main;
            const zoom = explorationZoom(camera.width, camera.height, bounds);
            const minZoom = 1.04;
            // Plein écran : le fond de la carte (dessiné dans `bounds`) couvre toujours tout l'écran, aucune bande vide,
            // même quand la rangée du groupe demanderait de reculer davantage ; la caméra reste dans le fond.
            const couvrir = coverZoom(camera.width, camera.height, bounds.width, bounds.height);
            const canevas = this.game.canvas.getBoundingClientRect();
            const cssParPixel = Math.max(canevas.width / camera.width, canevas.height / camera.height) || 1;
            // Les bandeaux du HUD recouvrent le haut et le bas de l'écran et n'acceptent pas le toucher. La caméra dépasse
            // la carte juste assez pour que la case du bord sorte sous le bandeau, et place Pestouille au milieu de la
            // zone libre : on n'a jamais besoin de toucher une case cachée, la caméra la dégage en suivant le groupe.
            const marges = this.margesHud;
            const tenirFile = hauteurFile ? (camera.height - marges.haut - marges.bas - 16) / hauteurFile : Infinity;
            const voulu = Math.min(Math.max(minZoom, zoom), (camera.width - 16) / formation.width, tenirFile);
            // Quand la file et la case devant Pestouille ne tiennent pas au zoom de couverture (marche est-ouest en
            // portrait), toute la scène dézoome juste assez (25/11), sans laisser de bande sur les côtés ; en haut et en
            // bas, le fond se prolonge en miroir.
            // A2 : le fond peint s'affiche à un facteur entier (px CSS par px de l'atlas). On prend l'entier sous le zoom
            // voulu ; s'il ne couvre plus l'écran, l'entier au-dessus, sauf si la file et la case devant n'y tiennent pas :
            // alors la scène dézoome à l'entier inférieur. Fractionnaire seulement si cet entier laisserait une bande sur
            // les côtés (exemption nommée dans fonds-facteur-entier.spec.ts).
            const parZoom = projection.scale * cssParPixel;
            const plancher = camera.width / bounds.width;
            const sous = (z: number) => Math.floor(z * parZoom + 1e-3) / parZoom;
            let dezoome = false, zoomFinal = sous(Math.max(couvrir, voulu));
            this.zoomFractionnaire = false;
            if (zoomFinal < couvrir - 1e-6) {
                const dessus = Math.ceil(couvrir * parZoom - 1e-3) / parZoom;
                if (!cadreFile || dessus <= voulu + 1e-6) zoomFinal = dessus;
                else {
                    dezoome = true;
                    const entier = sous(voulu);
                    zoomFinal = entier >= plancher - 1e-6 && entier > 0 ? entier : Math.max(voulu, plancher);
                    this.zoomFractionnaire = zoomFinal !== entier;
                }
            }
            camera.setZoom(zoomFinal);
            const haut = Math.max(0, marges.haut / camera.zoom - 0.85 * cellHeight);
            const bas = Math.max(0, marges.bas / camera.zoom - 0.15 * cellHeight);
            const margeY = dezoome ? Math.max(0, (camera.height / camera.zoom - bounds.height - haut - bas) / 2) : 0;
            const gauche = bounds.left, sommet = bounds.top - haut - margeY;
            const largeur = bounds.width, hauteur = bounds.height + haut + bas + 2 * margeY;
            camera.setBounds(gauche, sommet, largeur, hauteur);
            // La caméra vise la case de Pestouille, pas sa silhouette : sur la place, le groupe est dessiné plus bas
            // (premier plan) et la case au-dessus de lui passerait sous le bandeau.
            const decal = (marges.haut - marges.bas) / 2 / camera.zoom + (rowY - (y + 3));
            const lookBelow = -Math.min(24, heroSize * .35);
            // En file : la caméra vise le centre de la file, sans laisser sortir la case devant Pestouille (25/11).
            let viseX = 0, viseY = lookBelow;
            if (cadreFile) {
                const demiL = (camera.width - 16) / camera.zoom / 2, demiH = (camera.height - marges.haut - marges.bas - 16) / camera.zoom / 2;
                const borne = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
                const piedY = y + 3;
                viseX = borne((cadreFile.gauche + cadreFile.droite) / 2, zoneDevant.droite - demiL, zoneDevant.gauche + demiL) - x;
                viseY = borne((cadreFile.haut + cadreFile.bas) / 2, zoneDevant.bas - demiH, zoneDevant.haut + demiH) - piedY;
            }
            if (this.reduced) camera.centerOn(groupCenter + viseX, suivi.y + viseY - decal);
            else camera.startFollow(suivi, this.game.renderer.type === Phaser.WEBGL, 1, 1, followingOffset - viseX, -viseY + decal);
        };
    }

    private dessinerCollisions(terrain: readonly string[], portes: readonly TilePoint[], projection: ReturnType<typeof mapProjection>): void {
        const { bounds, cellWidth, cellHeight } = projection;
        const canvas = this.game.renderer.type === Phaser.CANVAS;
        const casePleine = (x: number, y: number, porte: boolean): void => {
            const cle = canvas ? (porte ? 'collision-porte' : 'collision-mur') : '__WHITE';
            const sprite = this.add.sprite(bounds.left + x * cellWidth, bounds.top + y * cellHeight, cle,
                canvas ? undefined : 'collision-pixel')
                .setOrigin(0).setDisplaySize(cellWidth, cellHeight).setAlpha(porte ? .50 : .35)
                .setDepth(Number.MAX_SAFE_INTEGER);
            if (!canvas) sprite.setTint(porte ? 0x00ff00 : 0xff0000);
        };
        for (const [y, ligne] of terrain.entries()) {
            for (let x = 0; x < ligne.length; x++) if (ligne[x] === '#') casePleine(x, y, false);
        }
        for (const { x, y } of portes) casePleine(x, y, true);
    }

    /** Intérieur vu de dessus, en carreaux des planches (e03-objets) : chaque case bloquée porte un bloc de pierre (mur),
     *  chaque case praticable une dalle (sol). Plus de façade peinte sous un plan vu de dessus (règle C0). */
    private dessinerTuiles(map: { width: number; height: number; terrain: readonly string[] }, tiled: Phaser.Tilemaps.Tilemap) {
        const cote = tiled.tileWidth * ECHELLE_TUILES;
        const tuiles = tuilesInterieur(map.terrain, tiled.getLayer('sol')!.data.flat().map(tuile => tuile.index));
        const largeur = map.width * cote, hauteur = map.height * cote;
        // Formes du plan « Temple des Racines » de la planche 02 (16 px) : bloc en relief pour les murs, dalle pour le sol.
        // Recolorées en pierre gris-bleu de fond-temple (PALETTE_TEMPLE, revue P12 de #36 : vert citron sur vert foncé,
        // « une haie sur de l'herbe ») ; la mousse verte d'origine ne reste qu'en liseré au pied des murs.
        // Mesures : tests/e2e/temple-contraste.spec.ts (contraste ≥ 3:1, WCAG 1.4.11 ; teinte gris-bleu).
        const planche = this.textures.get('planches-tuiles');
        const cles = ['temple-sol', 'temple-sol-variante', 'temple-pierre'];
        for (const [i, cle] of cles.entries()) {
            if (this.textures.exists(cle)) continue;
            const mur = cle === 'temple-pierre';
            const nom = mur ? 'temple-mur' : cle;
            const f = planche.add(nom, 0, (i + TUILE_TEMPLE_SOL - 1) * 16, 0, 16, 16) || planche.get(nom);
            const { cutWidth, cutHeight } = f;
            const toile = this.textures.createCanvas(cle, cutWidth, cutHeight)!;
            const ctx = toile.getContext();
            ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, cutWidth, cutHeight, 0, 0, cutWidth, cutHeight);
            const image = ctx.getImageData(0, 0, cutWidth, cutHeight);
            recolorer(image.data, mur ? PALETTE_TEMPLE.pierre : PALETTE_TEMPLE.dalle);
            ctx.putImageData(image, 0, 0);
            toile.refresh();
        }
        // Hors de la carte (marges des bandeaux du HUD), le mur continue : jamais de bande vide.
        this.add.rectangle(-largeur, -hauteur, largeur * 3, hauteur * 3, TEINTE_MUR).setOrigin(0).setDepth(-3);
        let horsSol = 0;
        tuiles.forEach((ligne, y) => ligne.forEach((gid, x) => {
            const mur = gid === TUILE_TEMPLE_MUR;
            const gauche = x * cote, haut = y * cote;
            const image = this.add.image(gauche, haut, cles[gid - TUILE_TEMPLE_SOL]!).setOrigin(0)
                .setDisplaySize(cote, cote).setDepth(mur ? -1.5 : -2);
            if (caseHorsSolTemple(map.terrain[y]![x]!, image.texture.key)) horsSol++;
            if (mur) {
                // Liseré de mousse au pied du mur, là où il donne sur le sol : les 3 rangées du haut de la tuile d'origine.
                const dessous = tuiles[y + 1]?.[x];
                if (dessous !== undefined && dessous !== TUILE_TEMPLE_MUR) {
                    this.add.image(gauche, (y + 1) * cote - cote * 3 / 16, 'planches-tuiles', 'temple-mur').setOrigin(0)
                        .setDisplaySize(cote, cote).setCrop(0, 0, 16, 3).setDepth(-1.45);
                }
                return;
            }
            // Dalle en contrebas : l'ombre portée du mur du dessus et de gauche (le relief se lit sans couleur).
            if (tuiles[y - 1]?.[x] === TUILE_TEMPLE_MUR) this.add.rectangle(gauche, haut, cote, cote * .28, 0x000000, .45).setOrigin(0).setDepth(-1.8);
            if (ligne[x - 1] === TUILE_TEMPLE_MUR) this.add.rectangle(gauche, haut, cote * .16, cote, 0x000000, .3).setOrigin(0).setDepth(-1.8);
        }));
        // Décor de la façade (braseros, lierre, colonnes, eau), découpé dans fond-temple, posé sur des faces de mur.
        const fond = texture('fond-temple');
        const source = this.textures.getFrame(fond.key, fond.frame);
        const atlas = this.textures.get(fond.key);
        for (const d of DECOR_TEMPLE) {
            const nom = `decor-temple-${d.nom}`;
            if (!atlas.has(nom)) atlas.add(nom, source.sourceIndex, source.cutX + d.x, source.cutY + d.y, d.w, d.h);
        }
        for (const { x, y, nom } of decorTemple(map.terrain)) {
            const d = DECOR_TEMPLE.find(e => e.nom === nom)!;
            // Sur un mur épais (mur aussi au-dessus), l'élément monte sur la case du dessus : il reste sur du mur.
            const k = Math.min(cote * 1.1 / d.w, (map.terrain[y - 1]?.[x] === '#' ? 1.9 : 1) * cote / d.h);
            this.add.image((x + .5) * cote, (y + 1) * cote, fond.key, `decor-temple-${nom}`).setOrigin(.5, 1)
                .setDisplaySize(d.w * k, d.h * k).setDepth(-1.4);
        }
        this.casesHorsSol = horsSol;
        return gridProjection(map, { left: 0, top: 0, width: largeur, height: hauteur }, ECHELLE_TUILES);
    }

    private dessinerFond(region: string, tiled: Phaser.Tilemaps.Tilemap, map?: { width: number; height: number; terrain: readonly string[] }) {
        const fond = explorationBackground(region);
        const { key, frame } = texture(fond);
        const image = this.add.sprite(WIDTH / 2, HEIGHT / 2, key, frame).setOrigin(0.5).setDepth(-1);
        if (map) this.casesHorsSol = casesHorsSolPeint(map, fond, { width: image.frame.realWidth, height: image.frame.realHeight });
        const projection = mapProjection(tiled, image);
        image.setScale(projection.scale);
        // Le fond se prolonge en miroir là où les gardes du HUD font dépasser la caméra.
        for (const sens of [-1, 1]) {
            this.add.sprite(image.x, image.y + sens * projection.bounds.height, key, frame).setOrigin(0.5).setDepth(-1)
                .setScale(projection.scale).setFlipY(true);
        }
        return projection;
    }

    private dessinerVillage(tiled: Phaser.Tilemaps.Tilemap) {
        const tileset = tiled.getTileset(SOL_VILLAGE)!;
        const sol = tiled.createLayer('sol', tileset, 0, 0) as Phaser.Tilemaps.TilemapLayer;
        sol.setScale(1).setDepth(-2);
        // Le décor hors carte suit le cycle de vie de la scène et ne fait pas partie des calques Tiled.
        const textureSol = this.textures.get(SOL_VILLAGE);
        if (!textureSol.has(LISIERE_VILLAGE)) {
            const planche = textureSol.get('__BASE');
            textureSol.add(SOL_VILLAGE, 0, 0, 0, planche.width, planche.height);
            const lisiere = tileset.getTileTextureCoordinates(tableVillage.gids.lisiere) as { x: number; y: number };
            textureSol.add(LISIERE_VILLAGE, 0, lisiere.x, lisiere.y, tiled.tileWidth, tiled.tileHeight);
        }
        // Sud de la carte (arbitrage du 28/11) : là où la caméra dépasse la dernière rangée, le sol de cette rangée se
        // prolonge colonne par colonne (lisière, rivière) et sa forêt continue en quinconce. Ajouté au rendu, pour toute
        // carte du village (source, générée, éditée, partagée) : le relief et sa taille ne changent pas.
        const derniere = tiled.height - 1, cw = tiled.tileWidth, ch = tiled.tileHeight;
        const gids = Array.from({ length: tiled.width }, (_, x) =>
            tiled.getTileAt(x, derniere, true, 'sol')?.index ?? tableVillage.gids.lisiere);
        const solSud = gids.map((gid, x) => {
            const cadre = gid === tableVillage.gids.lisiere ? LISIERE_VILLAGE : `sol-${gid}`;
            if (!textureSol.has(cadre)) {
                const coin = tileset.getTileTextureCoordinates(gid) as { x: number; y: number };
                textureSol.add(cadre, 0, coin.x, coin.y, cw, ch);
            }
            return this.add.tileSprite(x * cw, tiled.heightInPixels, cw, ch, SOL_VILLAGE, cadre).setOrigin(0).setDepth(-2);
        });
        const boisee = (x: number) => gids[x] === tableVillage.gids.lisiere && gids[x + 1] === tableVillage.gids.lisiere;
        const foretSud: Phaser.GameObjects.Sprite[][] = [];
        // Gardés d'un rendu à l'autre, arbres de la forêt créés à la demande compris.
        const objets: Phaser.GameObjects.GameObject[] = [];
        // Rangée r sous la carte : un arbre (32 px de haut, ancré en bas) couvre les rangées r - 1 et r ; le décalage
        // alterne en partant de celui de la dernière rangée de la carte (arbres aux colonnes paires).
        const boiser = (hauteur: number) => {
            const rangees = hauteur > 0 ? Math.ceil(hauteur / ch) + 1 : 0;
            for (let r = foretSud.length; r < rangees; r++) {
                const y = tiled.heightInPixels + (r + 1) * ch;
                const arbres = Array.from({ length: tiled.width }, (_, x) => x).filter(x => x % 2 === (r % 2 === 0 ? 1 : 0) && boisee(x))
                    .map(x => this.add.sprite(x * cw + 2, y, cleDecorVillage('arbre')).setOrigin(0, 1).setDepth(y));
                foretSud.push(arbres);
                objets.push(...arbres);
            }
            foretSud.forEach((rangee, r) => rangee.forEach(arbre => arbre.setVisible(r < rangees)));
            for (const sprite of solSud) sprite.setSize(cw, Math.max(1, hauteur)).setVisible(hauteur > 0);
        };
        const pleins = (tiled.getObjectLayer('decors')?.objects ?? []).map(o => ({
            id: o.name,
            sprite: this.add.sprite(o.x ?? 0, o.y ?? 0, cleDecorVillage(o.name))
                .setOrigin(0, 1).setScale(1).setDepth(proprieteTiled(o, 'plan') === 'sol' ? -1 : o.y ?? 0)
        }));
        const habitants = (tiled.getObjectLayer('reperes')?.objects ?? []).filter(o => o.type === 'pnj').map(o => {
            const atlas = `v2-pnj-${o.name}`;
            const animation = `village/${atlas}/${o.name}/idle`;
            const art = heroArt(o.name);
            const cadreInitial = art ? this.anims.get(art.idle)?.frames[0] : undefined;
            const frame = cadreInitial ? cadrePersonnageVillage(cadreInitial.textureFrame, cadreInitial.textureKey)
                : this.anims.get(animation)?.frames[0]?.textureFrame ?? cadrePersonnageVillage(o.name === 'eglantine' ? 'eglantine-terrain' : o.name);
            const sprite = this.add.sprite((o.x ?? 0) + 8, (o.y ?? 0) + 14, PERSONNAGES_VILLAGE, frame)
                .setOrigin(.5, 1).setScale(1).setDepth((o.y ?? 0) + 14);
            if (!this.reduced && this.anims.exists(animation)) sprite.play(animation);
            return { id: o.name, sprite, lieu: proprieteTiled(o, 'lieu'), locuteur: proprieteTiled(o, 'locuteur') };
        });
        // Nord de la carte (30/11, carte sous le HUD) : même prolongement au-dessus de la première rangée, pour que la
        // caméra puisse descendre les premières rangées jouables sous le HUD sans laisser de bande vide.
        const gidsNord = Array.from({ length: tiled.width }, (_, x) =>
            tiled.getTileAt(x, 0, true, 'sol')?.index ?? tableVillage.gids.lisiere);
        const solNord = gidsNord.map((gid, x) => {
            const cadre = gid === tableVillage.gids.lisiere ? LISIERE_VILLAGE : `sol-${gid}`;
            if (!textureSol.has(cadre)) {
                const coin = tileset.getTileTextureCoordinates(gid) as { x: number; y: number };
                textureSol.add(cadre, 0, coin.x, coin.y, cw, ch);
            }
            return this.add.tileSprite(x * cw, 0, cw, ch, SOL_VILLAGE, cadre).setOrigin(0).setDepth(-2).setVisible(false);
        });
        const boiseeNord = (x: number) => gidsNord[x] === tableVillage.gids.lisiere && gidsNord[x + 1] === tableVillage.gids.lisiere;
        const foretNord: Phaser.GameObjects.Sprite[][] = [];
        // Rangée r au-dessus de la carte : un arbre (32 px, ancré en bas) dont le pied est sur le bord nord - r rangées.
        const boiserNord = (hauteur: number) => {
            const rangees = hauteur > 0 ? Math.ceil(hauteur / ch) + 1 : 0;
            for (let r = foretNord.length; r < rangees; r++) {
                const y = -r * ch;
                const arbres = Array.from({ length: tiled.width }, (_, x) => x).filter(x => x % 2 === (r % 2 === 0 ? 1 : 0) && boiseeNord(x))
                    .map(x => this.add.sprite(x * cw + 2, y, cleDecorVillage('arbre')).setOrigin(0, 1).setDepth(y));
                foretNord.push(arbres);
                objets.push(...arbres);
            }
            foretNord.forEach((rangee, r) => rangee.forEach(arbre => arbre.setVisible(r < rangees)));
            for (const sprite of solNord) sprite.setPosition(sprite.x, -Math.max(1, hauteur)).setSize(cw, Math.max(1, hauteur)).setVisible(hauteur > 0);
        };
        // Les deux colonnes extérieures du village sont de la lisière. Continuer ce sol jusque dans les
        // coins des prolongements nord et sud, sans ajouter de cases à la carte jouable.
        const solsLateraux = [-1, 1].map(sens => this.add.tileSprite(sens < 0 ? 0 : tiled.widthInPixels, 0,
            cw, ch, SOL_VILLAGE, LISIERE_VILLAGE).setOrigin(sens < 0 ? 1 : 0, 0).setDepth(-2).setVisible(false));
        objets.push(...solsLateraux);
        const arbresLateraux: Phaser.GameObjects.Sprite[] = [];
        const boiserCotes = (zone: ReturnType<typeof bornesCameraVillage>) => {
            const largeur = Math.ceil((zone.width - tiled.widthInPixels) / 2);
            for (const sol of solsLateraux) {
                sol.setVisible(largeur > 0);
                if (largeur > 0) sol.setY(zone.top).setSize(largeur, zone.height);
            }
            // Réutiliser les arbres au redimensionnement. Le quinconce part du bord et reste hors carte.
            let n = 0;
            const bas = zone.top + zone.height;
            for (let r = Math.floor(zone.top / ch); largeur > 0 && r * ch < bas + ch; r++) {
                const y = (r + 1) * ch;
                for (let dx = (r % 2 === 0 ? 2 : cw); dx < largeur; dx += 2 * cw) {
                    for (const sens of [-1, 1]) {
                        let arbre = arbresLateraux[n++];
                        if (!arbre) {
                            arbre = this.add.sprite(0, 0, cleDecorVillage('arbre')).setOrigin(sens < 0 ? 1 : 0, 1);
                            arbresLateraux.push(arbre);
                            objets.push(arbre);
                        }
                        arbre.setPosition(sens < 0 ? -dx : tiled.widthInPixels + dx, y).setDepth(y).setVisible(true);
                    }
                }
            }
            for (; n < arbresLateraux.length; n++) arbresLateraux[n]!.setVisible(false);
        };
        const basDessine = () => Math.max(tiled.heightInPixels, ...foretSud.flat().filter(a => a.visible).map(a => a.getBounds().bottom));
        objets.push(sol, ...solSud, ...solNord, ...pleins.map(p => p.sprite), ...habitants.map(p => p.sprite));
        return { objets,
            sol, solSud, foretSud, boiser, boiserNord, boiserCotes, basDessine, pleins, habitants, reduced: this.reduced };
    }

    private mondeVillage(s: GameState, map: NonNullable<GameData['maps']>[string], tiled: Phaser.Tilemaps.Tilemap,
        position: GridPosition, action?: GameAction): void {
        this.village ??= this.dessinerVillage(tiled);
        const { boiser, boiserNord, boiserCotes } = this.village;
        const projection = projectionVillage(tiled);
        this.projection = projection;
        const { bounds, point } = projection;
        const camera = this.cameras.main;
        const meneurId = this.gameData.presentation?.leader ?? s.party[0]?.id;
        const groupe = [...s.party].sort((a, b) => Number(b.id === meneurId) - Number(a.id === meneurId));
        const presents = new Set(groupe.map(member => member.id));
        for (const { id, lieu, sprite } of this.village.habitants) {
            sprite.setVisible(!presents.has(id));
            if (!lieu || !sprite.visible) continue;
            const repere = this.gameData.mapLocations?.[lieu];
            if (!repere) continue;
            const sortie = map.exits.find(exit => samePoint(exit.at, repere.at) && exitDestination(this.gameData, map.id, exit));
            this.ciblesTerrain.push(sortie ? { sprite, at: repere.at, sortie: sortie.id } : { sprite, at: repere.at });
            this.landmarkSprites.push(sprite);
        }
        if (this.afficherCollisions) this.dessinerCollisions(map.terrain, map.exits.map(exit => exit.at), projection);
        this.casesHorsSol = this.village.sol.layer.data.reduce((total, row, y) => total
            + row.filter((tile, x) => map.terrain[y]?.[x] === '.' && (tile.index < 1 || tableVillage.impraticables.includes(tile.index))).length, 0);
        const trace = traceDuGroupe(map.terrain, position.at, this.facing, this.tracesMeneur, 16);
        const tracePixels = trace.map(point);
        const [departX, departY] = tracePixels[0]!;
        const moving = this.previousPosition?.mapId === map.id && !samePoint(this.previousPosition.at, position.at);
        this.piedVillage = [departX, departY];
        this.orienterHabitants(moving);
        const membres = groupe.map(member => {
            const art = heroArt(member.id);
            const pose = member.id === meneurId ? pestouillePose(this.facing, 'idle') : undefined;
            const reposCompagnon = this.boucleRejeu && !action ? reposDirectionnel[member.id]?.[this.facing] : undefined;
            const idle = pose?.animation ?? reposCompagnon ?? art?.idle;
            const cadreIdle = idle ? this.anims.get(idle)?.frames[0] : undefined;
            const frame = cadreIdle ? cadrePersonnageVillage(cadreIdle.textureFrame, cadreIdle.textureKey) : cadrePersonnageVillage(member.definitionId);
            const courant = this.partySprites.get(member.id);
            const sprite = courant ?? this.add.sprite(departX, departY, PERSONNAGES_VILLAGE, frame).setOrigin(.5, 1).setScale(1);
            if (!courant) this.partySprites.set(member.id, sprite);
            sprite.setVisible(true);
            if (pose) sprite.setFlipX(pose.flip);
            else if (moving) sprite.setFlipX(this.facing === 'west');
            const reposer = (): void => {
                if (!this.reduced && idle) sprite.play(`village/${idle}`, true);
                else sprite.stop().setTexture(PERSONNAGES_VILLAGE, frame);
            };
            const horizontal = this.facing === 'east' || this.facing === 'west';
            const animation = action?.type === 'use_exit' ? (pose ? posesSecondaires.village.envol : undefined)
                : action?.type === 'rest' ? (pose ? posesSecondaires.village.repos : undefined)
                : moving ? (pose ? this.etapeTrajet > 0 && horizontal
                    ? (this.etapeTrajet < 3 ? posesSecondaires.village.trajet : posesSecondaires.village.course)
                    : pestouillePose(this.facing, 'walk').animation : art?.walk) : undefined;
            if (!this.reduced && animation && this.anims.exists(`village/${animation}`)) {
                sprite.play({ key: `village/${animation}`, repeat: action?.type === 'use_exit' && !this.boucleRejeu ? 0 : -1 }, true);
                if (action?.type === 'use_exit' && !this.boucleRejeu) sprite.once('animationcomplete', reposer);
            } else reposer();
            return { id: member.id, sprite, reposer };
        });
        const boites = membres.map(({ sprite }) => ({ x: -sprite.width / 2, y: -sprite.height, width: sprite.width, height: sprite.height }));
        const places = placerSurTrace(tracePixels, boites, 4);
        const leader = meneurId && this.partySprites.get(meneurId);
        if (!leader) return;
        const rejeu = this.boucleRejeu;
        let decalageVisee = 0;
        let decalageCadre = 0;
        let demiHauteurUtile = 0;
        const cadrerFile = (): void => {
            const cadres = membres.map(({ sprite }) => sprite.getBounds());
            const [viseX, viseY] = rejeu ? [departX, Math.round(departY)] : [leader.x, leader.y];
            const axe = (vise: number, min: number, max: number, demiCadre: number): number => {
                const marge = 2; // Pixels de jeu, pour l'arrondi de la caméra et des sprites.
                const debut = max - demiCadre + marge;
                const fin = min + demiCadre - marge;
                return debut <= fin ? Phaser.Math.Clamp(vise, debut, fin) : (min + max) / 2;
            };
            const x = axe(viseX, Math.min(...cadres.map(b => b.left)), Math.max(...cadres.map(b => b.right)), camera.displayWidth / 2);
            const centre = axe(viseY - decalageVisee, Math.min(...cadres.map(b => b.top)), Math.max(...cadres.map(b => b.bottom)), demiHauteurUtile);
            // Si la file dépasse la zone libre, priorité au meneur et à sa case entière.
            const y = Phaser.Math.Clamp(centre, viseY + projection.cellHeight * .15 + 2 - demiHauteurUtile,
                Math.min(cadres[0]!.top, viseY - projection.cellHeight * .85) + demiHauteurUtile - 2) - decalageCadre;
            if (rejeu) camera.centerOn(x, y);
            else camera.setFollowOffset(leader.x - x, leader.y - y);
        };
        const positionner = ({ x, y }: { x: number; y: number }, i: number): void => {
            const pied = Math.round(y);
            membres[i]!.sprite.setPosition(Math.round(x), pied).setDepth(pied);
        };
        this.casesGroupe = places.map(({ x, y }, i) => {
            const at = projection.cell(x, y);
            return { id: membres[i]!.id, at, muree: map.terrain[at.y]?.[at.x] === '#' };
        });
        if (moving && !this.reduced && tracePixels[1]) {
            const [x, y] = tracePixels[1];
            const boucle = this.boucleRejeu;
            const poser = (t: number): void => {
                const pied: [number, number] = [Phaser.Math.Linear(x, departX, t), Phaser.Math.Linear(y, departY, t)];
                placerSurTrace([pied, ...tracePixels.slice(1)], boites, 4).forEach(positionner);
                if (!rejeu && !this.locuteurCadre) cadrerFile();
            };
            poser(0);
            this.tweens.addCounter({
                from: 0, to: 1, duration: STEP_MS, ease: 'Sine.InOut', repeat: boucle ? -1 : 0,
                onUpdate: tween => { poser(tween.getValue() ?? 1); },
                onComplete: () => { if (!boucle) for (const { reposer } of membres) reposer(); }
            });
        } else places.forEach(positionner);
        // Rangées boisées de la carte sous la dernière rangée jouable : elles passent déjà derrière la garde basse.
        const derniereJouable = map.terrain.reduce((d, ligne, y) => ligne.includes('.') ? y : d, map.terrain.length - 1);
        const fondSud = Math.max(0, bounds.height - (derniereJouable + 1) * projection.cellHeight);
        // Rangées boisées au-dessus de la première rangée jouable : elles passent déjà sous le HUD.
        const fondNord = Math.max(0, map.terrain.findIndex(ligne => ligne.includes('.'))) * projection.cellHeight;
        this.cameraFrame = () => {
            const locuteur = this.village?.habitants.find(({ locuteur, sprite }) =>
                locuteur !== undefined && locuteur === this.locuteurCadre && sprite.visible)?.sprite;
            const { width, height } = this.scale.gameSize;
            const gardeHaut = Math.ceil(this.margesHud.haut);
            const gardeBas = Math.ceil(this.margesHud.bas);
            const hauteurUtile = height - gardeHaut - gardeBas;
            const cadre = hauteurUtile >= 64;
            const haut = 0;
            camera.setViewport(0, haut, width, height - haut);
            camera.setZoom(ZOOM_VILLAGE_CSS / this.cssParPixel()).setRoundPixels(true);
            // À la borne sud, la dernière rangée jouable remonte au-dessus de la garde basse (et du dialogue) : la caméra
            // descend sous la carte de ce qu'il faut, et la forêt du sud remplit cette marge.
            const basDialogue = locuteur ? this.basDialogue : 0;
            const margeSud = Math.ceil(Math.max((Math.max(gardeBas, basDialogue) + (locuteur ? 2 * camera.zoom : 0)) / camera.zoom - fondSud,
                camera.displayHeight - bounds.height, 0));
            // La carte passe sous le HUD (30/11) : à la borne nord, la caméra monte au-dessus de la carte de ce
            // qu'il faut pour que la première rangée jouable sorte de la garde haute, et la forêt du nord remplit la marge.
            const margeNord = margeNordVillage(gardeHaut, camera.zoom, fondNord);
            const zone = bornesCameraVillage(bounds, camera.displayWidth, margeNord, margeSud);
            camera.setBounds(zone.left, zone.top, zone.width, zone.height);
            boiser(margeSud);
            boiserNord(margeNord);
            boiserCotes(zone);
            demiHauteurUtile = cadre ? hauteurUtile / (2 * camera.zoom) : camera.displayHeight / 2;
            decalageVisee = cadre ? 0 : Math.round((this.margesHud.haut - this.margesHud.bas) / (2 * camera.zoom));
            decalageCadre = cadre ? Math.round((gardeHaut - gardeBas - haut) / (2 * camera.zoom)) : 0;
            this.zoomFractionnaire = false;
            if (locuteur) {
                camera.stopFollow().preRender();
                const dessus = Math.max(0, gardeHaut - camera.y) / camera.zoom;
                const dessous = basDialogue / camera.zoom;
                const sprite = locuteur.getBounds();
                const centre = centreLocuteurVillage(camera.worldView, sprite, dessus, dessous);
                // Si les gardes laissent trop peu de place, garder le locuteur dans le champ de la caméra.
                camera.centerOn(centre?.x ?? sprite.centerX, centre?.y ?? sprite.centerY);
            } else {
                if (!rejeu) camera.startFollow(leader, true);
                // Suivre le meneur en gardant les suiveurs dans le cadre dès que la file y tient.
                cadrerFile();
            }
            camera.preRender();
        };
    }

    private battle(s: GameState, action: GameAction | undefined, events: readonly BattleEvent[], vol?: { fige: boolean; impact: () => void; survivants?: readonly string[] }): void {
        const battle = s.battle;
        if (!battle) return;
        const fond = this.backdrop(battle.units.some(u => u.boss) ? backgrounds.boss : backgrounds.battle).setDepth(-1);
        const players = battle.units.filter(u => u.team === 'player');
        const heroes = players.map(u => {
            const art = heroArt(u.id);
            const pose = u.id === this.gameData.presentation?.leader ? pestouillePose(this.facing, 'idle') : undefined;
            const name = pose?.frame.slice('sprite-'.length) ?? art?.profile ?? foeArt(u.definitionId);
            const sprite = this.sprite(name, 0, 0, 83).setDepth(1);
            if (pose) sprite.setFlipX(pose.flip);
            const idle = pose?.animation ?? art?.idle;
            if (idle && !this.reduced) sprite.play(idle);
            if (u.hp <= 0) return sprite.setAlpha(0.3).stop();
            if (this.reduced || (vol && u.id === this.gameData.presentation?.leader) || action?.type !== 'battle' || !idle) return sprite;
            const { strikes, hit } = battleFeedback(events, u.id);
            const breath = action.commands.some(c => c.actorId === u.id && c.type === 'skill' && c.skillId === this.gameData.presentation?.breath);
            const reaction = strikes ? (breath ? 'breath' : 'attack') : hit ? 'hurt' : undefined;
            const reactionPose = pose && reaction ? pestouillePose(this.facing, reaction) : undefined;
            const context = regionOf(s.node) === 'temple' ? 'temple' : 'forest';
            const attack = reactionsPestouille[context].attack;
            const lateral = this.facing === 'east' || this.facing === 'west';
            const griffe = action.commands.some(c => c.type === 'skill' && c.actorId === u.id && c.skillId === this.gameData.presentation?.claw);
            const variante = pose && lateral && reaction === 'attack' ? (griffe ? 'm01-heros/pestouille/attack' : attack)
                : pose && lateral && reaction === 'hurt' ? reactionsPestouille[context].hurt : undefined;
            const animation = variante ?? reactionPose?.animation ?? (!pose && strikes ? attaques[u.id] : undefined);
            if (animation) {
                if (!this.boucleRejeu) sprite.once('animationcomplete', () => { sprite.play(idle); });
                sprite.play({ key: animation, repeat: this.boucleRejeu ? -1 : 0 });
            }
            return sprite;
        });
        const enemies = battle.units.filter(u => u.team === 'enemy' && u.hp > 0).map(u => ({
            sprite: this.sprite(foeArt(u.definitionId, u.id), 0, 0, 115), boss: u.boss, id: u.id
        }));
        this.battleSprites = [
            ...heroes.map((sprite, index) => ({ id: players[index]!.id, sprite, team: 'hero' as const })),
            ...enemies.map(({ id, sprite }) => ({ id, sprite, team: 'enemy' as const }))
        ];
        const placements = new Map<Phaser.GameObjects.Sprite, () => void>();
        for (const sprite of heroes) this.suivreAnimation(sprite, () => { placements.get(sprite)?.(); });
        const presentation = this.gameData.presentation;
        const leader = heroes[players.findIndex(unit => unit.id === presentation?.leader)];
        const targets = vol && presentation ? ciblesSouffle(action, events, presentation.leader, presentation.breath) : [];
        const shots = leader ? enemies.filter(enemy => targets.includes(enemy.id)).map(enemy => ({
            ...enemy,
            boule: this.sprite(bouleDeFeu, 0, 0, 80, 'p02-pestouille').setOrigin(0.5).setDepth(3),
            trainee: this.sprite('trainee-souffle', 0, 0, 32, 'p02-pestouille').setOrigin(0, 0.5).setDepth(2)
        })) : [];
        this.tirs = shots.map(({ id, boule, trainee }) => ({ cible: id, boule, trainee }));
        let progress = vol?.fige ? 0.5 : this.reduced ? 1 : 0;
        let direction: Facing | undefined;
        const centre = (sprite: Phaser.GameObjects.Sprite) => {
            const box = this.emplacement(sprite);
            return { x: box.centerX, y: box.centerY };
        };
        const positionProjectiles = (): void => {
            if (!leader || !direction || !shots.length) return;
            const box = leader.getBounds();
            // Coordonnées de la gueule dans le cadre d’attaque de chaque vue.
            const x = direction === 'east' ? .92 : direction === 'west' ? .08 : .5;
            const y = direction === 'north' ? .24 : direction === 'south' ? .56 : .54;
            const depart = { x: box.left + x * box.width, y: box.top + y * box.height };
            this.projectiles = shots.map(({ sprite, id, boule, trainee }) => {
                const cible = sprite.getBounds();
                // Viser le corps, juste au-dessus du milieu de la boîte.
                const arrivee = { x: cible.centerX, y: cible.top + .49 * cible.height };
                const dx = arrivee.x - depart.x, dy = arrivee.y - depart.y;
                const flightX = depart.x + dx * progress, flightY = depart.y + dy * progress;
                boule.setPosition(flightX, flightY);
                trainee.setPosition(depart.x, depart.y).setRotation(Math.atan2(dy, dx));
                trainee.setDisplaySize(Math.hypot(dx, dy) * progress, 24);
                return trajetSouffle(depart, arrivee, id);
            });
        };
        if (leader) this.suivreAnimation(leader, positionProjectiles);
        this.cameraFrame = () => {
            const camera = this.cameras.main;
            const zoom = coverZoom(camera.width, camera.height, WIDTH, HEIGHT);
            const formation = battleFormation(camera.width, camera.height, this.battleInsets(), heroes.length);
            camera.setZoom(zoom).centerOn(WIDTH / 2, HEIGHT / 2);
            this.fondEntier(fond, zoom);
            const place = (sprite: Phaser.GameObjects.Sprite, { x, bottom, size }: ReturnType<typeof formation.hero>, pestouille = false) => (): void => {
                const frame = sprite.frame;
                const scale = size / (zoom * Math.max(frame.realWidth, frame.realHeight));
                const pivotX = x + (sprite.originX - 0.5) * frame.realWidth * scale * zoom;
                const pivotY = pestouille ? bottom : bottom - (1 - sprite.originY) * frame.realHeight * scale * zoom;
                sprite.setPosition(WIDTH / 2 + (pivotX - camera.width / 2) / zoom, HEIGHT / 2 + (pivotY - camera.height / 2) / zoom);
                this.tailleHeros(sprite, size / zoom, pestouille);
            };
            // Pendant le vol du souffle, les survivants tiennent déjà leur place d'après l'impact : un ennemi touché au doigt
            // pendant le vol ne saute pas ailleurs quand la formation se recentre. Les vaincus restent à leur place d'avant.
            const survivants = vol?.survivants ? enemies.filter(e => vol.survivants!.includes(e.id)) : enemies;
            const finales = new Map(survivants.map((e, i) => [e, formation.enemy(i, e.boss, survivants.length)]));
            const enemySlots = enemies.map((e, i) => finales.get(e) ?? formation.enemy(i, e.boss, enemies.length));
            enemies.forEach(({ sprite }, i) => { place(sprite, enemySlots[i]!)(); });
            const rapprochement = avanceRangee(formation.hero(0), finales.size ? [...finales.values()] : enemySlots);
            heroes.forEach((sprite, i) => {
                const slot = formation.hero(i);
                placements.set(sprite, place(sprite, { ...slot, bottom: slot.bottom - rapprochement }, sprite === leader));
            });
            for (const update of placements.values()) update();
            const target = shots[0];
            if (leader && target) {
                const next = directionSouffle(centre(leader), centre(target.sprite));
                if (direction !== next) {
                    direction = next;
                    const pose = pestouillePose(next, 'breath');
                    leader.stop().setTexture(pose.key, pose.frame).setFlipX(pose.flip);
                    placements.get(leader)?.();
                    if (!this.reduced && !vol?.fige) leader.play({ key: pose.animation, repeat: 0 });
                }
                positionProjectiles();
            }
        };
        if (!vol) return;
        if (!shots.length) { this.time.delayedCall(0, vol.impact); return; }
        if (vol.fige) return;
        this.tweens.addCounter({
            from: progress, to: 1, duration: this.reduced ? 110 : 380, completeDelay: 100, ease: 'Linear',
            onUpdate: tween => { progress = tween.getValue() ?? 1; positionProjectiles(); },
            onComplete: () => {
                for (const { boule, trainee } of shots.splice(0)) {
                    boule.destroy();
                    trainee.destroy();
                }
                this.tirs = [];
                this.projectiles = [];
                vol.impact();
            }
        });
    }

    /** Le coffre s'ouvre (il sursaute) et l'objet en sort, s'élève puis s'efface. Sans animation : rien de plus. */
    private ouvrirCoffre(objet: string, coffre: Phaser.GameObjects.Sprite): void {
        if (this.reduced) return;
        const { x, y, scaleX, scaleY } = coffre;
        this.tweens.add({ targets: coffre, scaleX: scaleX * 1.12, scaleY: scaleY * 0.9, duration: 120, yoyo: true, repeat: 1 });
        const sprite = this.sprite(objet, x, y - 6, 26).setDepth(y + 2).setAlpha(0);
        this.tweens.addCounter({
            from: 0, to: 1, duration: 1200, ease: 'Sine.Out',
            onUpdate: tween => {
                const t = tween.getValue() ?? 1;
                sprite.setPosition(x, y - 6 - t * 34).setAlpha(t < 0.8 ? Math.min(1, t * 4) : (1 - t) * 5);
            },
            onComplete: () => { sprite.destroy(); }
        });
    }

    private puzzle(s: GameState, point: (at: TilePoint) => [number, number], tile: number): void {
        const puzzle = s.puzzle;
        const anchor = this.gameData.mapLocations?.[s.node]?.at;
        if (!puzzle || !anchor) return;
        if (puzzle.kind === 'switches') {
            puzzle.on.forEach((on, i) => {
                const [x, y] = point({ x: anchor.x - 1 + i, y: anchor.y - RANGEE_LANTERNES });
                this.sprite('lanterne', x, y, tile * 1.5).setAlpha(on ? 1 : 0.45).setDepth(y);
                // Chaque lanterne a son levier (26/11) : basculé quand elle est allumée.
                this.sprite('levier', x, y + tile * 0.9, tile * 0.9).setFlipX(on).setDepth(y + 1);
            });
            // L'interrupteur mural de la salle, au bout de la rangée : il éclaire quand toutes les lanternes brûlent.
            const [ix, iy] = point({ x: anchor.x - 1 + puzzle.on.length, y: anchor.y - RANGEE_LANTERNES });
            this.sprite('interrupteur-mural', ix, iy, tile * 1.1).setAlpha(puzzle.on.every(Boolean) ? 1 : 0.7).setDepth(iy);
            return;
        }
        // Les dalles couvrent exactement leur case de la carte (le groupe s'y pose, captures du 28/11).
        const cell = (column: number, row: number): [number, number] => {
            const [x, y] = point(blockTile(anchor, column, row));
            return [x, y + 0.15 * tile];
        };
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

/** Rangée des lanternes et de leurs leviers, au-dessus du groupe (26/11) : à une case, le groupe les cachait. */
const RANGEE_LANTERNES = 3;

export function startRenderer(view: GameView): void {
    // Un contexte WebGL émulé peut saturer le navigateur, y compris la file des entrées.
    const probe = document.createElement('canvas').getContext('webgl');
    const rendererInfo = probe?.getExtension('WEBGL_debug_renderer_info');
    const renderer: unknown = probe && rendererInfo ? probe.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) : undefined;
    const logiciel = typeof renderer === 'string' && /swiftshader|llvmpipe|softpipe|software rasterizer/iu.test(renderer);
    probe?.getExtension('WEBGL_lose_context')?.loseContext();
    const canvas = !probe || logiciel;
    const game = new Phaser.Game({
        type: canvas ? Phaser.CANVAS : Phaser.WEBGL, parent: 'scene', width: WIDTH, height: HEIGHT, backgroundColor: '#131f33',
        pixelArt: true, antialias: false, audio: { noAudio: true },
        input: { keyboard: false, mouse: false, touch: false, gamepad: false },
        scale: { mode: Phaser.Scale.RESIZE }, scene: [view]
    });
    const observer = new ResizeObserver(() => { if (game.scale.getParentBounds()) game.scale.refresh(); });
    observer.observe(document.getElementById('scene')!);
    game.events.once(Phaser.Core.Events.DESTROY, () => { observer.disconnect(); });
}
