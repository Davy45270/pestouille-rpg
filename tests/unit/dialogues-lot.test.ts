import { expect, it } from 'vitest';
import dictionnaire from '../../content/dialogues/first_flame.json';
import scene from '../../content/scenes/first_flame.json';
import localisation from '../../content/v1.0/localisation.json';
import { data } from './slice-bot';

type Dialogue = { fr: readonly string[]; en: readonly string[] };
type Dictionnaire = Readonly<Record<string, Dialogue>>;
type Event = { kind: string; choices?: readonly { dialogueId?: string; label?: string }[]; jobDialogues?: Record<string, string> };
type Node = { name: string; dialogueId?: string; dialogueIds?: readonly string[]; event?: Event;
    questEvents?: readonly { questId: string; dialogueId?: string; event: Event }[] };

const choix = (event?: Event): string[] => (event?.choices ?? []).flatMap(choice => choice.dialogueId ?? []);
const lieux: readonly Node[] = Object.values(scene.nodes);
const principale = [...new Set(lieux.flatMap(node => [
    ...(node.dialogueIds ?? (node.dialogueId ? [node.dialogueId] : [])),
    ...Object.values(node.event?.jobDialogues ?? {}), ...choix(node.event),
    ...(node.questEvents ?? []).filter(entry => entry.questId === 'quest_first_flame')
        .flatMap(entry => [...(entry.dialogueId ? [entry.dialogueId] : []), ...choix(entry.event)])
]).concat('roncier_phases', 'retour_eglantine'))];

// Les rappels d'une scène facultative peuvent être des actions ou des promesses, sans nom propre.
const rappelsFacultatifs = [
    { quete: 'quest_reunion', fr: /compter les quatre voix|on avance ensemble|une lumière pour quatre/iu,
        en: /count (?:our|the) four voices|we go together|one light for four/iu },
    { quete: 'quest_oree', fr: /pierre où le Soufflin avait joué|marque que Nox avait dessinée/iu,
        en: /stone where the (?:Gustling|Soufflin) played|mark Nox drew/iu },
    { quete: 'quest_vigie', fr: /Mirabelle a gardé son banc/iu, en: /Mirabelle kept her bench/iu },
    { quete: 'quest_lanternes', fr: /ronde des lanternes|coffre du dessin/iu, en: /lantern round|chest from the drawing/iu },
    { quete: 'quest_potager', fr: /potager du campement/iu, en: /camp(?:'s|ement) herb patch/iu }
];

function rappelsDansLaPrincipale(script: Dictionnaire): string[] {
    return principale.flatMap(id => rappelsFacultatifs.filter(({ fr, en }) =>
        script[id]?.fr.some(line => fr.test(line)) || script[id]?.en.some(line => en.test(line)))
        .map(({ quete }) => `${id} rappelle ${quete}`));
}

it('les dialogues et les branches de la quête principale évitent les rappels des scènes facultatives', () => {
    expect(rappelsDansLaPrincipale(dictionnaire)).toEqual([]);
    expect(rappelsDansLaPrincipale({ ...dictionnaire, doyen_choix_b: {
        fr: ["Aubépin : Souviens-toi de compter les quatre voix."], en: ["Aubépin: Remember to count our four voices."]
    } })).toEqual(['doyen_choix_b rappelle quest_reunion']);
});

const nomsAnglais: Readonly<Record<string, string>> = localisation.en;
const nomsFrancais: Readonly<Record<string, string>> = localisation.fr;
const nomsAnciens = ['Ember Drake', 'Grove Guard', 'Moon Moth', 'River Wisp', 'Wisp', 'Crystal Imp',
    'Night Moth', 'Gustling', 'Dewdrop', 'Flameling', 'Bramble'];
const raccourcisFrancais: Readonly<Record<string, string>> = { moonmoth: 'Phalène', riverwisp: 'Follet' };
const contientNom = (line: string, name: string): boolean => {
    const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('’', "'");
    return new RegExp(`(?<!\\p{L})${literal}(?!\\p{L})`, 'u').test(line);
};

function nomsHorsGlossaire(script: Dictionnaire): string[] {
    const erreurs: string[] = [];
    const autorises = new Set(Object.values(nomsAnglais));
    const interdits = [...new Set([...nomsAnciens, ...Object.keys(nomsAnglais).map(id => nomsFrancais[id] ?? data.names[id]!)])]
        .filter(name => !autorises.has(name));
    for (const [id, dialogue] of Object.entries(script)) {
        for (const [i, en] of dialogue.en.entries()) {
            const fr = dialogue.fr[i] ?? '';
            for (const nom of interdits) if (contientNom(en, nom)) erreurs.push(`${id}:${i} : ${nom}`);
            for (const [creature, nom] of Object.entries(nomsAnglais)) {
                const nomsFr = [nomsFrancais[creature] ?? data.names[creature]!, raccourcisFrancais[creature]].filter(Boolean);
                if (nomsFr.some(n => contientNom(fr, n!)) && !contientNom(en, nom)) erreurs.push(`${id}:${i} attend ${nom}`);
            }
        }
    }
    return erreurs;
}

it('chaque mention anglaise de créature reprend le nom du glossaire', () => {
    expect(nomsHorsGlossaire(dictionnaire)).toEqual([]);
    expect(nomsHorsGlossaire({ essai: { fr: ['Un Cristalin attend.'], en: ['A Crystal Imp waits.'] } }))
        .toEqual(['essai:0 : Crystal Imp', 'essai:0 attend Cristalin']);
    expect(nomsHorsGlossaire({ essai: { fr: ['Un Cristalin attend.'], en: ['A Shardling waits.'] } }))
        .toEqual(['essai:0 attend Cristalin']);
});

it('les répliques françaises et les libellés de choix suivent la même typographie', () => {
    const labels = lieux.flatMap(node => [node.event, ...(node.questEvents ?? []).map(entry => entry.event)]
        .flatMap(event => (event?.choices ?? []).flatMap(choice => choice.label ?? [])));
    const textes = [...Object.values(dictionnaire).flatMap(dialogue => dialogue.fr), ...labels];
    expect(textes.filter(line => /’|(?<!\u00a0)[;:!?]|«(?!\u00a0)|(?<!\u00a0)»/u.test(line))).toEqual([]);
});
