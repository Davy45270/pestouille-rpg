import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import table from '../../assets/cartes/decoupe.json' with { type: 'json' };

const root = process.env.PLANCHES;
if (!root) throw new Error('PLANCHES doit désigner le dossier des planches originales.');
const work = mkdtempSync(join(tmpdir(), 'pestouille-tuiles-'));
try {
    const size = table.taille;
    const tiles = table.tuiles.map(({ nom, x, y }) => {
        const path = join(work, `${nom}.png`);
        execFileSync('magick', [join(root, table.planche), '-crop', `${size}x${size}+${x}+${y}`, '+repage', path]);
        return path;
    });
    const reference = 'assets/cartes/tuiles.png';
    execFileSync('magick', [...tiles, '+append', '-strip', `PNG24:${reference}`]);
    mkdirSync('public/assets/cartes', { recursive: true });
    copyFileSync(reference, 'public/assets/cartes/tuiles.png');
} finally {
    rmSync(work, { recursive: true, force: true });
}
