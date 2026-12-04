import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baseCi, changedFiles } from './e2e-impact.ts';
import type { SelectionVitest } from './ci-suite.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = baseCi(process.env.CI_PIPELINE_EVENT ?? '', root, process.env.CI_PREV_COMMIT_SHA, process.env.E2E_BASE);
const files = changedFiles(base, 'HEAD', root);
const selection: SelectionVitest = { base: files === null ? null : base, files: files ?? [] };
writeFileSync('.vitest-select.out', `${JSON.stringify(selection, null, 2)}\n`);
