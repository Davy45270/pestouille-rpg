import { expect, test } from 'vitest';
import scene from '../../content/scenes/first_flame.json';
import village from '../../content/tiled/village.json';

test('chaque interlocuteur du village a une présence près de son lieu', () => {
    const markers = village.layers.find(l => l.name === 'reperes')?.objects ?? [];
    for (const [lieu, node] of Object.entries(scene.nodes).filter(([id]) => id.startsWith('village.'))) {
        const repere = markers.find(o => o.name === lieu)!;
        for (const e of [('event' in node ? node.event : undefined), ...('questEvents' in node ? node.questEvents.map(q => q.event) : [])]) {
            if (!e || e.kind !== 'talk' && e.kind !== 'join') continue;
            const nom = ('speaker' in e ? e.speaker : 'hero' in e ? scene.heroes[e.hero as keyof typeof scene.heroes].name : undefined);
            if (!nom || nom === 'Pestouille' || ['Lila', 'Nox', 'Borin'].includes(nom) && e.kind === 'talk') continue;
            expect(markers.some(o => o.type === 'pnj' && o.properties?.some(p => p.name === 'locuteur' && p.value === nom)
                && Math.abs(o.x - repere.x) <= 3 * 16 && Math.abs(o.y - repere.y) <= 3 * 16), `${lieu} / ${nom}`).toBe(true);
        }
    }
});
