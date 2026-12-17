import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import lock from '../../assets.lock.json';

it.each(lock.assets)('vérifie l’empreinte verrouillée de $path', ({ path, sha256 }) => {
    expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(sha256);
});
