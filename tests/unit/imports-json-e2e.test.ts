import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

function propriete(noeud: ts.Node | undefined, nom: string): ts.Expression | undefined {
    if (!noeud || !ts.isObjectLiteralExpression(noeud)) return undefined;
    const champ = noeud.properties.find(element => ts.isPropertyAssignment(element)
        && (ts.isIdentifier(element.name) || ts.isStringLiteral(element.name))
        && element.name.text === nom);
    return champ && ts.isPropertyAssignment(champ) ? champ.initializer : undefined;
}

test('les imports JSON des fichiers e2e déclarent le type json', () => {
    const dossier = 'tests/e2e';
    const erreurs: string[] = [];
    for (const fichier of readdirSync(dossier, { recursive: true, withFileTypes: true })) {
        if (!fichier.isFile() || !/\.[cm]?[jt]sx?$/u.test(fichier.name)) continue;
        const chemin = join(fichier.parentPath, fichier.name);
        const source = ts.createSourceFile(chemin, readFileSync(chemin, 'utf8'), ts.ScriptTarget.Latest, true);

        function verifier(module: ts.Node | undefined, type: ts.Node | undefined, noeud: ts.Node) {
            if (module && ts.isStringLiteralLike(module) && module.text.endsWith('.json')
                && !(type && ts.isStringLiteral(type) && type.text === 'json')) {
                erreurs.push(`${chemin}:${source.getLineAndCharacterOfPosition(noeud.getStart()).line + 1}`);
            }
        }

        function visiter(noeud: ts.Node) {
            if ((ts.isImportDeclaration(noeud) && noeud.importClause?.phaseModifier !== ts.SyntaxKind.TypeKeyword)
                || (ts.isExportDeclaration(noeud) && !noeud.isTypeOnly)) {
                const attributs = noeud.attributes;
                const type = attributs?.token === ts.SyntaxKind.WithKeyword
                    ? attributs.elements.find(element => element.name.text === 'type')?.value
                    : undefined;
                verifier(noeud.moduleSpecifier, type, noeud);
            }
            if (ts.isCallExpression(noeud) && noeud.expression.kind === ts.SyntaxKind.ImportKeyword) {
                const [module, options] = noeud.arguments;
                verifier(module, propriete(propriete(options, 'with'), 'type'), noeud);
            }
            ts.forEachChild(noeud, visiter);
        }

        visiter(source);
    }
    expect(erreurs.sort()).toEqual([]);
});
