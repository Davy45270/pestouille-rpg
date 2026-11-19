import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkAssets } from '@pestouille/assets-pipeline';

export { checkAssets, budgetProblems, type Budget } from '@pestouille/assets-pipeline';

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        const problems = Object.values(checkAssets(process.cwd())).flat();
        if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
        else console.log('Atlas, transparence, provenance, empreintes et budget vérifiés.');
    } catch (error) { console.error(`Validation des assets : ${String(error)}`); process.exitCode = 1; }
}
