import creatures from '../../../assets/cartes/creatures.json' with { type: 'json' };
import type { DialogueTone, Facing } from '@pestouille/engine';

interface Frame { frame: { x: number; y: number; w: number; h: number }; duration: number }
interface Atlas { frames: Record<string, Frame>; meta: { size: { w: number; h: number } } }
interface AtlasVariant { atlas: string; echelle?: number }
type Variant = (AtlasVariant & { repli?: AtlasVariant }) | { miroir: Facing };
interface Manifest {
    pivot: { x: number; y: number };
    variantes?: Record<Facing, Variant>;
    tags: Record<string, { frames: string[]; durations: number[] }>;
}

// Les noms des tables, dont les vingt tables v2 du village, sont les clés des atlas.
const manifests = import.meta.glob<Manifest>('../../../assets/manifests/*.json', { eager: true, import: 'default' });
// Les poses réservées au PNG réduit du village ne figurent pas dans les anciens WebP.
const village = import.meta.glob<Manifest>('../../../assets/export/v2-pnj-*.manifest.json', { eager: true, import: 'default' });
export function animationsHabitant(key: string) {
    return village[`../../../assets/export/${key}.manifest.json`]?.tags;
}
const sheets = import.meta.glob<Atlas>('../../../public/assets/*.json', { eager: true, import: 'default' });
export const atlases = Object.entries(manifests).map(([path, manifest]) => {
    const key = path.slice(path.lastIndexOf('/') + 1, -5);
    const sheet = sheets[`../../../public/assets/${key}.json`];
    if (!sheet) throw new Error(`Atlas absent : ${key}`);
    return { key, ...sheet, pivot: manifest.pivot, tags: manifest.tags };
});

export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}assets/${path}?v=${import.meta.env.EMPREINTE_ASSETS}`;
export const redrawn = ['cristal-luciole', 'eglantine-portrait', 'eglantine-terrain', 'flammeche-pleine',
    'flammeche-vide', 'fronde-lianes', 'graine-petard', 'nenuphine-lotus', 'nenuphine'] as const;
const redrawnKeys = new Set<string>(redrawn);

export function texture(name: string, sheet?: string) {
    if (redrawnKeys.has(name)) return { key: name, frame: undefined, atlas: undefined };
    const frame = `sprite-${name}`;
    const atlas = atlases.find(a => (sheet === undefined || sheet === a.key) && Object.hasOwn(a.frames, frame));
    if (!atlas) throw new Error(`Cadre absent : ${sheet ?? 'atlas'}/${name}`);
    return { key: atlas.key, frame, atlas };
}

export const pestouilleExpressions: Readonly<Record<DialogueTone, string>> = {
    joie: 'pestouille-expression-joie',
    mefiance: 'pestouille-expression-mefiance',
    surprise: 'pestouille-expression-surprise',
    colere: 'pestouille-expression-colere',
    bouderie: 'pestouille-expression-bouderie',
    sommeil: 'pestouille-expression-sommeil'
};

export function spriteImage(name: string, label = '', sheet?: string): HTMLElement {
    const { key, frame, atlas } = texture(name, sheet);
    const el = document.createElement(frame ? 'span' : 'img');
    el.className = 'illustration';
    el.dataset.sprite = name;
    el.dataset.cadre = frame ? `${key}/${frame}` : `redessine/${key}`;
    if (el instanceof HTMLImageElement) {
        el.src = assetUrl(`redessine/${key}.png`);
        el.alt = label;
    } else if (atlas && frame) {
        const rect = atlas.frames[frame]?.frame;
        if (!rect) throw new Error(`Cadre absent : ${key}/${frame}`);
        const { x, y, w, h } = rect;
        const size = atlas.meta.size;
        el.style.aspectRatio = `${w} / ${h}`;
        el.style.backgroundImage = `url("${assetUrl(`${key}.webp`)}")`;
        el.style.backgroundSize = `${100 * size.w / w}% ${100 * size.h / h}%`;
        el.style.backgroundPosition = `${size.w === w ? 0 : 100 * x / (size.w - w)}% ${size.h === h ? 0 : 100 * y / (size.h - h)}%`;
        if (label) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); }
        else el.setAttribute('aria-hidden', 'true');
    }
    return el;
}

/** Les huit morceaux de bordure gardent les coins à taille native. Le centre laisse passer le fond du texte. */
export function cadreFenetre(nom: 'case-inventaire' | 'panneau-dialogue'): HTMLElement {
    const cadre = spriteImage(nom);
    const { frame, atlas } = texture(nom);
    const { x, y, w, h } = atlas!.frames[frame!]!.frame;
    const taille = atlas!.meta.size;
    const image = cadre.style.backgroundImage;
    cadre.classList.add('cadre');
    cadre.style.backgroundImage = 'none';
    cadre.style.aspectRatio = 'auto';
    // Un filet central de seize pixels évite la flèche déjà peinte en bas à droite du parchemin.
    const bandes = (n: number) => [[0, 8], [Math.floor(n / 2) - 8, 16], [n - 8, 8]] as const;
    for (const [j, [dy, hauteur]] of bandes(h).entries()) {
        for (const [i, [dx, largeur]] of bandes(w).entries()) {
            if (i === 1 && j === 1) continue;
            const bord = document.createElement('span');
            bord.style.gridArea = `${j + 1} / ${i + 1}`;
            bord.style.backgroundImage = image;
            bord.style.backgroundSize = `${100 * taille.w / largeur}% ${100 * taille.h / hauteur}%`;
            bord.style.backgroundPosition = `${100 * (x + dx) / (taille.w - largeur)}% ${100 * (y + dy) / (taille.h - hauteur)}%`;
            cadre.append(bord);
        }
    }
    return cadre;
}

/** Une vraie image pour contrôler le chargement, y compris quand le portrait est dans un atlas. */
export function portraitImage(name: string, label: string): HTMLElement {
    const { key, frame, atlas } = texture(name);
    if (!atlas || !frame) {
        const image = spriteImage(name, label);
        image.classList.add('portrait-dialogue');
        return image;
    }
    const rect = atlas.frames[frame]!.frame;
    const { w, h } = atlas.meta.size;
    const image = document.createElement('img');
    image.className = 'illustration';
    image.src = assetUrl(`${key}.webp`);
    image.alt = label;
    image.dataset.sprite = name;
    image.dataset.cadre = `${key}/${frame}`;
    if (rect.w === w && rect.h === h) {
        image.classList.add('portrait-dialogue');
        return image;
    }
    const portrait = document.createElement('span');
    portrait.className = 'portrait-dialogue';
    const crop = document.createElement('span');
    crop.className = 'decoupe-portrait';
    crop.style.aspectRatio = `${rect.w} / ${rect.h}`;
    crop.style.setProperty('--ratio-portrait', String(rect.w / rect.h));
    image.style.width = `${100 * w / rect.w}%`;
    image.style.left = `${-100 * rect.x / rect.w}%`;
    image.style.top = `${-100 * rect.y / rect.h}%`;
    crop.append(image);
    portrait.append(crop);
    return portrait;
}

export const heroIds = ['pestouille', 'lila', 'borin', 'nox'] as const;
export const heroes = {
    pestouille: { profile: 'pestouille-cote-a', portrait: 'pestouille-portrait', mini: 'mini-pestouille', walk: 'pestouille-east/pestouille/walk', idle: 'pestouille-east/pestouille/idle' },
    lila: { profile: 'lila-cote-a', portrait: 'lila-portrait', mini: 'mini-lila', walk: 'm01-heros/lila/walk', idle: 'm01-heros/lila/idle' },
    borin: { profile: 'borin-cote-a', portrait: 'borin-portrait', mini: 'mini-borin', walk: 'm01-heros/borin/walk', idle: 'm01-heros/borin/idle' },
    nox: { profile: 'nox-cote-a', portrait: 'nox-portrait', mini: 'mini-nox', walk: 'm01-heros/nox/walk', idle: 'm01-heros/nox/idle' }
} as const;
const heroesById: Readonly<Record<string, typeof heroes[typeof heroIds[number]]>> = heroes;
export function heroArt(id: string) { return heroesById[id]; }

type PestouilleAnimation = 'idle' | 'walk' | 'attack' | 'hurt' | 'run' | 'fly' | 'breath' | 'sleep' | 'victory';

const pestouilleAnimations: Readonly<Record<PestouilleAnimation, string>> = {
    idle: 'pestouille/idle', walk: 'pestouille/walk', attack: 'pestouille/attack', hurt: 'pestouille/hurt',
    run: 'pestouille/run', fly: 'pestouille/fly', breath: 'pestouille/breath',
    sleep: 'pestouille/sleep', victory: 'pestouille/victory'
};

export const attaques: Readonly<Partial<Record<string, string>>> = {
    lila: 'm01-heros/lila/attack', borin: 'm01-heros/borin/attack', nox: 'm01-heros/nox/attack'
};

export const posesSecondaires = {
    village: { trajet: 'm01-heros/pestouille/walk', course: 'p02-pestouille/pestouille/run',
        repos: 'e04-heros/pestouille/sleep', envol: 'e04-heros/pestouille/fly-east' },
    forest: { trajet: 'pestouille-east/pestouille/walk', course: 'p02-pestouille/pestouille/run',
        repos: 'p02-pestouille/pestouille/sleep', envol: 'p02-pestouille/pestouille/fly' },
    temple: { trajet: 'e04-heros/pestouille/walk-east', course: 'e04-heros/pestouille/run-east',
        repos: 'p02-pestouille/pestouille/sleep', envol: 'p02-pestouille/pestouille/fly' }
} as const;
export const reactionsPestouille = {
    forest: { attack: 'pestouille-east/pestouille/attack', hurt: 'pestouille-east/pestouille/hurt' },
    temple: { attack: 'e04-heros/pestouille/attack-east', hurt: 'pestouille-east/pestouille/hurt' }
} as const;
export const reposDirectionnel: Readonly<Partial<Record<string, Readonly<Partial<Record<Facing, string>>>>>> = {
    pestouille: { north: 'e04-heros/pestouille/idle-north', south: 'e04-heros/pestouille/idle-south', east: 'e04-heros/pestouille/idle-east' },
    borin: { north: 'e04-heros/borin/idle-north', south: 'e04-heros/borin/idle-south' },
    lila: { north: 'e04-heros/lila/idle-north', south: 'e04-heros/lila/idle-south' },
    nox: { north: 'e04-heros/nox/idle-north', south: 'e04-heros/nox/idle-south' }
};

export function pestouillePose(direction: Facing, animation: PestouilleAnimation) {
    const variants = manifests['../../../assets/manifests/p02-pestouille.json']?.variantes;
    const variant = variants?.[direction];
    const flip = variant !== undefined && 'miroir' in variant;
    const view = flip ? variants?.[variant.miroir] : variant;
    if (!view || !('atlas' in view)) throw new Error(`Direction de Pestouille absente : ${direction}`);
    // De face et de dos, le souffle est inclus dans l'attaque.
    const tag = pestouilleAnimations[animation === 'breath' && !view.repli ? 'attack' : animation];
    const profile = variants?.east;
    const primary = atlases.find(a => a.key === view.atlas);
    const selected = primary?.tags[tag] ? view : profile && 'atlas' in profile ? profile.repli : undefined;
    const atlas = selected === view ? primary : atlases.find(a => a.key === selected?.atlas);
    const frame = atlas?.tags[tag]?.frames[0];
    if (!selected || !frame) throw new Error(`Pose de Pestouille absente : ${direction}/${tag}`);
    return { key: selected.atlas, frame, animation: `${selected.atlas}/${tag}`, flip, scale: selected.echelle ?? 1 };
}

// Habitants du village (plan de contenu, § 3) : chacun a sa figure, découpée du panneau « PNJ (exemples) »
// d'Éléments 03 (assets/source/e03-personnages.decoupe.json), et paraît à son lieu. Clé : l’identifiant du personnage.
export const habitants: Readonly<Record<string, string>> = {
    aubepin: 'pnj-sage', brioche: 'pnj-boulanger', sauge: 'pnj-villageoise', mirabelle: 'pnj-fillette'
};

export const foes: Readonly<Record<string, string>> = { ...creatures, roncier: 'roncier' };
export const foeArt = (id: string, unitId = id): string => unitId.startsWith('rejeton') ? 'souche' : foes[id] ?? 'mossling';

export const backgrounds = {
    village: 'fond-village', forest: 'fond-foret', camp: 'fond-campement', temple: 'fond-temple', battle: 'fond-combat-foret', boss: 'fond-combat-roncier'
} as const;

export const explorationBackground = (region: string): string =>
    region === 'forest' ? backgrounds.forest : region === 'temple' ? backgrounds.temple : backgrounds.village;

export const landmarks: Readonly<Record<string, readonly string[]>> = {
    'forest.entry': ['coffre'], 'forest.glade': ['fleur-bleue'],
    'forest.spring': ['cristal'], 'forest.camp': ['panneau', 'lanterne'],
    'forest.temple_gate': ['pnj-encapuchonne', 'pont-bois'],
    'temple.hall': ['dalle-mousse'], 'temple.blocks': ['bloc-pousser', 'plaque-pression'],
    'temple.switches': ['levier', 'interrupteur-mural'], 'temple.key': ['coffre-dore'],
    'temple.antechamber': ['cristal-socle', 'parchemin'], 'temple.boss': ['grille']
};
/** Repères dessinés à côté de leur case (24/11) : le cristal de la source est un décor plein, posé sur une case murée
 * deux cases à l'est du repère où le groupe s'arrête ; la case entre les deux reste dégagée. De même (25/11), le coffre
 * de l'orée et le panneau et la lanterne du campement sont posés trois cases au sud de leur lieu, sur des cases murées :
 * le groupe qui s'y tient ne les recouvre plus. */
export const decalageRepere: Readonly<Record<string, { x: number; y: number }>> = {
    'forest.spring': { x: 2, y: 0 }, 'forest.entry': { x: 0, y: 3 }, 'forest.camp': { x: 0, y: 3 },
    // Le socle de cristal et le parchemin de l'antichambre (15,12) recouvraient la dalle du hall voisin (16,12) et
    // passaient sous le groupe : posés trois cases au nord, contre le fond de la salle, sur des cases murées.
    'temple.antechamber': { x: 0, y: -3 },
    // Le coffre doré (26/11) était caché derrière le groupe arrêté sur sa case : posé trois cases au nord.
    'temple.key': { x: 0, y: -3 }
};

export const commands: Readonly<Record<string, readonly string[]>> = {
    attack: ['bouton-attaque', 'commande-attaque'], skills: ['bouton-competence', 'commande-competence'],
    items: ['bouton-objet', 'commande-objet'], defend: ['bouton-defense', 'commande-defense'],
    flee: ['bouton-fuite', 'commande-fuite'], soothe: ['competence-protection']
};
export const skills: Readonly<Record<string, string>> = {
    fire_breath: 'competence-souffle', dragon_claw: 'competence-griffe', dragon_guard: 'competence-protection',
    spark: 'competence-etincelle', aimed_shot: 'fronde-lianes', heal: 'competence-protection'
};
export const items: Readonly<Record<string, string>> = {
    healing_herb: 'feuille', root_key: 'cle', first_flame: 'flamme-orange', frost_shard: 'eclat-givre',
    fire_seed: 'graine-petard', feather: 'plume', boots: 'bottes', silver_ring: 'anneau-argent', leaf_pollen: 'feuille-doree', bark_charm: 'feuille-doree'
};
export const flammes = ['flamme-orange', 'flamme-rouge', 'flamme-bleue', 'flamme-verte',
    'flamme-cyan', 'flamme-violette', 'flamme-rose'] as const;
export const iconesEquipement = ['epee', 'bouclier', 'armure', 'anneau', 'bottes', 'anneau-argent'] as const;
export const iconesObjets = ['potion-rouge', 'potion-bleue', 'livre', 'grimoire', 'plume', 'eclat-givre', 'graine-petard'] as const;
export const portraitsMetiers = {
    guardian: 'metier-guerrier', mage: 'metier-mage', scout: 'metier-eclaireur', dragon: 'metier-sage',
    healer: 'metier-pretre', artisan: 'metier-artisan', alchemist: 'metier-alchimiste', bard: 'metier-barde'
} as const;
export const croquisBestiaire = [
    'florifeu', 'sanglieron', 'givreloup', 'champignon', 'sanglier-epineux', 'plante-buisson', 'coffre-mimic', 'mage-sombre',
    'loup-givre', 'mossling-fleuri', 'champignon-mignon', 'champignon-mignon-evolue', 'lapin', 'sanglier-brun', 'sanglier-brun-evolue'
] as const;
export const itemArt = (id: string): string => items[id] ?? 'bourse';
export const menuArt = {
    inventaire: 'menu-objets', equipement: 'epee', competences: 'menu-competences', metiers: 'menu-metiers', quetes: 'menu-quetes',
    carte: 'menu-carte', options: 'menu-options'
} as const;
export const interfaceArt = ['logo', 'portrait-hud', 'barre-pv', 'barre-pm', 'minicarte', 'cristal-luciole',
    'carte-monde', 'parchemin-quete', 'case-inventaire', 'panneau-dialogue', 'bouton-oui', 'bouton-non', 'coeur', 'jauge', 'affinite-eau', 'affinite-feu', 'affinite-terre', 'fleche-haut', 'tiret', 'fleche-bas', 'coche', 'exp', 'embleme-quete', 'aubepin-portrait', 'lanterne', 'bloc-pousser', 'plaque-pression', 'bloc-pierre', 'dalles',
    'metier-guerrier', 'metier-mage', 'metier-eclaireur', 'metier-sage'] as const;

export const usedTextures: readonly string[] = [
    ...Object.values(heroes).flatMap(h => [h.profile, h.portrait, h.mini]), ...Object.values(backgrounds),
    ...Object.values(foes), 'souche', ...Object.values(landmarks).flat(), ...Object.values(commands).flat(),
    ...Object.values(skills), ...Object.values(items), ...Object.values(menuArt), ...interfaceArt, ...redrawn
];
