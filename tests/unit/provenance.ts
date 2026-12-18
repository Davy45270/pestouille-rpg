import { readFileSync } from 'node:fs';

interface Origine {
    id: string;
    atlas: string;
    origine: string;
    planche: string;
    cadre_source?: string;
}

// Le registre contient plusieurs milliers de cadres. Éviter d’inférer une union de tous les objets JSON.
export const provenance = JSON.parse(readFileSync('assets/provenance.json', 'utf8')) as { assets: Origine[] };
