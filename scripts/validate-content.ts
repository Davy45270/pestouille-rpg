import { contentErrors, sceneContentErrors, sourceContentErrors, toWorld } from '../packages/content/src/index.ts';
import { validateWorld } from '@pestouille/world';
import scene from '../content/scenes/first_flame.json' with { type: 'json' };
import { personnages as checkCharacters } from '../packages/content/src/generated/validators.mjs';
import personnages from '../content/dialogues/personnages.json' with { type: 'json' };
import dialogues from '../content/dialogues/first_flame.json' with { type: 'json' };
import references from '../content/v1.0/references.json' with { type: 'json' };
import world from '../content/world/first_flame.json' with { type: 'json' };
import { contentFileErrors } from './content-files.ts';
import { loadContent, loadSourceContent } from './load-content.ts';

const slice = loadContent('content');
const source = loadSourceContent('content/v1.0');
const errors = [...contentFileErrors('content'), ...contentErrors(slice), ...sourceContentErrors(source, references), ...sceneContentErrors(scene, dialogues, slice), ...validateWorld(toWorld(world))];
if (!checkCharacters(personnages)) errors.push('Distribution des habitants invalide');
for (const [id, { lieu }] of Object.entries(personnages)) {
    if (!Object.hasOwn(scene.nodes, lieu)) errors.push(`Habitant ${id} : lieu inconnu ${lieu}`);
}
for (const [key, value] of [
    ['leader', Object.hasOwn(scene.heroes, scene.presentation.leader)],
    ['breath', slice.skills.some(skill => (skill as { id: string }).id === scene.presentation.breath)],
    ['claw', slice.skills.some(skill => (skill as { id: string }).id === scene.presentation.claw)],
    ['basicAttack', slice.skills.some(skill => (skill as { id: string }).id === scene.presentation.basicAttack)],
    ['trophy', slice.items.some(item => (item as { id: string }).id === scene.presentation.trophy)],
    ['camp', (scene.nodes as Record<string, { event?: { kind: string } }>)[scene.presentation.camp]?.event?.kind === 'rest'],
    ['clinic', Object.hasOwn(scene.nodes, scene.presentation.clinic)]
] as const) {
    if (!value) errors.push(`Présentation : référence inconnue pour ${key}`);
}
for (const entry of slice.encounters as { id: string; lesson?: { hero: string } }[]) {
    if (entry.lesson && !Object.hasOwn(scene.heroes, entry.lesson.hero)) errors.push(`${entry.id} : héros de la leçon inconnu`);
}
if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else {
    console.log(`Contenu valide. ${source.creatures.length} créatures, ${source.jobs.length} métiers, ${source.quests.length} quêtes du MVP, ${slice.quests.length} quête de la tranche verticale, ${slice.bosses.length} boss. Graphe accessible.`);
}
