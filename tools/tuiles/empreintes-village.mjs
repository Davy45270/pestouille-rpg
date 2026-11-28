import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mapPreview } from '../../packages/content/src/map-preview.ts';

const source = readFileSync(0);
const caption = 'Village des Lucioles — overworld';
const digest = value => createHash('sha256').update(value).digest('hex');

process.stdout.write(JSON.stringify({
    caption,
    sourceHash: digest(source),
    previewHash: digest(mapPreview(JSON.parse(source.toString('utf8')), caption)),
}, null, 2) + '\n');
