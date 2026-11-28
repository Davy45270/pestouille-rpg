// AJV compile sous Node. Le module produit ne charge que les auxiliaires d'exécution.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import standalone from 'ajv/dist/standalone/index.js';

const schemas = new URL('../packages/content/src/schemas/', import.meta.url);
const ajv = new Ajv2020({ allErrors: true, strict: true, inlineRefs: false, code: { source: true, esm: true, lines: true } });
const exportsByName = {};
for (const directory of ['', 'v1.0/']) {
    for (const file of readdirSync(new URL(directory, schemas)).sort()) {
        if (!file.endsWith('.schema.json')) continue;
        const path = directory + file;
        const name = file.replace('.schema.json', '').replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
        const exportName = directory ? 'source' + name[0].toUpperCase() + name.slice(1) : name;
        ajv.addSchema(JSON.parse(readFileSync(new URL(path, schemas), 'utf8')), path);
        exportsByName[exportName] = path;
    }
}

const imports = new Map();
const body = standalone(ajv, exportsByName).replace(/\brequire\(("[^"]+")\)\.default/g, (_, path) => {
    if (!imports.has(path)) imports.set(path, `runtime${imports.size}`);
    return imports.get(path);
});
const header = '// Généré par npm run generate:validators.\n';
// Node expose l'objet CommonJS, alors que Vite peut déjà en extraire l'export par défaut.
const preamble = [...imports].map(([path, binding]) =>
    `import ${binding}Module from ${path.replace(/"$/, '.js"')};\n` +
    `const ${binding} = typeof ${binding}Module === 'function' ? ${binding}Module : ${binding}Module.default;\n`).join('');
const declarations = "import type { ValidateFunction } from 'ajv';\n" +
    Object.keys(exportsByName).map(name => `export const ${name}: ValidateFunction<unknown>;\n`).join('');
for (const [file, content] of [['validators.mjs', preamble + body], ['validators.d.mts', declarations]]) {
    const output = new URL(`../packages/content/src/generated/${file}`, import.meta.url);
    if (process.argv.includes('--check')) {
        if (readFileSync(output, 'utf8') !== header + content) throw new Error(`${file} périmé : npm run generate:validators`);
    } else {
        writeFileSync(output, header + content);
    }
}
