// Chargement Node du dossier content/ (tests et outillage seulement ; le jeu chargera le contenu par Vite).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_CONTENT_FILE_BYTES } from '../packages/content/src/content-limits.ts';
import type { ContentBundle, SourceContent } from '@pestouille/content';

const kinds = ['monsters', 'skills', 'items', 'jobs', 'encounters', 'quests', 'bosses'] as const;

export function readContent(path: string): unknown {
    if (statSync(path).size > MAX_CONTENT_FILE_BYTES) throw new Error(`${path} : fichier de contenu trop volumineux (limite ${MAX_CONTENT_FILE_BYTES / 1024} Kio)`);
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

function loadCollections<const K extends readonly string[]>(root: string, collections: K): Record<K[number], unknown[]> {
    return Object.fromEntries(collections.map(kind => [
        kind, readdirSync(join(root, kind)).filter(file => file.endsWith('.json')).sort()
            .map(file => readContent(join(root, kind, file)))
    ])) as Record<K[number], unknown[]>;
}

export function loadContent(root: string): ContentBundle {
    const { monsters, ...rest } = loadCollections(root, kinds);
    return { creatures: monsters, ...rest };
}

export function loadSourceContent(root: string): SourceContent {
    return loadCollections(root, ['creatures', 'skills', 'items', 'jobs', 'encounters', 'quests']);
}
