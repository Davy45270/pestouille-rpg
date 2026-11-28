import { expect, test } from 'vitest';
import { playableTiledMaps } from '@pestouille/content';
import scene from '../../content/scenes/first_flame.json';
import dialogues from '../../content/dialogues/first_flame.json';

test('les locuteurs des scènes et des répliques du village ont une figure près de leur lieu', () => {
    const markers = playableTiledMaps.village_lucioles_overworld!.layers[2].objects;
    const heros = new Set(Object.values(scene.heroes).map(h => h.name));
    const lignes = dialogues as Record<string, { fr: string[] }>;
    for (const [lieu, node] of Object.entries(scene.nodes).filter(([id]) => id.startsWith('village.'))) {
        const repere = markers.find(o => o.name === lieu)!;
        const present = (locuteur: string) => markers.some(o => o.type === 'pnj'
            && o.properties?.some(p => p.name === 'locuteur' && p.value === locuteur)
            && Math.abs(o.x - repere.x) <= 3 * 16 && Math.abs(o.y - repere.y) <= 3 * 16);
        for (const page of [node, ...('questEvents' in node ? node.questEvents : [])]) {
            const event = 'event' in page ? page.event : undefined;
            if (!event || event.kind !== 'talk' && event.kind !== 'join') continue;
            const nom = 'speaker' in event ? event.speaker : 'hero' in event ? scene.heroes[event.hero as keyof typeof scene.heroes].name : undefined;
            if (typeof nom === 'string' && (!heros.has(nom) || event.kind === 'join')) {
                expect(present(nom), `${lieu} / ${nom}`).toBe(true);
            }
            const references = [
                ...('dialogueId' in page && typeof page.dialogueId === 'string' ? [page.dialogueId] : []),
                ...('dialogueIds' in page ? page.dialogueIds as string[] : []),
                ...('choices' in event && Array.isArray(event.choices) ? (event.choices as { dialogueId: string }[]).map(c => c.dialogueId) : [])
            ];
            for (const id of references) {
                for (const line of lignes[id]?.fr ?? []) {
                    const locuteur = /^([\p{Lu}][\p{L}]+)\s*:/u.exec(line)?.[1];
                    if (locuteur && !heros.has(locuteur)) expect(present(locuteur), `${id} / ${locuteur}`).toBe(true);
                }
            }
        }
    }
});
