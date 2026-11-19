import { contentErrors, sceneContentErrors, sourceContentErrors, toWorld } from '../packages/content/src/index.ts';
import { validateWorld } from '@pestouille/world';
import scene from '../content/scenes/first_flame.json' with { type: 'json' };
import { personnages as checkCharacters } from '../packages/content/src/generated/validators.mjs';
import personnages from '../content/dialogues/personnages.json' with { type: 'json' };
import dialogues from '../content/dialogues/first_flame.json' with { type: 'json' };
import references from '../content/v1.0/references.json' with { type: 'json' };
import world from '../content/world/first_flame.json' with { type: 'json' };
import { loadContent, loadSourceContent } from './load-content.ts';

const slice = loadContent('content');
const source = loadSourceContent('content/v1.0');
const errors = [...contentErrors(slice), ...sourceContentErrors(source, references), ...sceneContentErrors(scene, dialogues, slice), ...validateWorld(toWorld(world))];
if (!checkCharacters(personnages)) errors.push('Distribution des habitants invalide');
for (const [id, { lieu }] of Object.entries(personnages)) {
    if (!Object.hasOwn(scene.nodes, lieu)) errors.push(`Habitant ${id} : lieu inconnu ${lieu}`);
}
if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else {
    console.log(`Contenu valide. ${source.creatures.length} créatures, ${source.jobs.length} métiers, ${source.quests.length} quêtes du MVP, ${slice.quests.length} quête de la tranche verticale, ${slice.bosses.length} boss. Graphe accessible.`);
}
