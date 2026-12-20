import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const project = fileURLToPath(new URL('../', import.meta.url));
const forbidden = [];
for (const area of ['shared', 'cms/src']) {
  const dir = path.join(project, area);
  for (const relative of await readdir(dir, { recursive: true })) {
    if (!/\.tsx?$/.test(relative)) continue;
    const file = path.join(dir, relative);
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest);
    for (const statement of source.statements) {
      if (ts.isImportDeclaration(statement)) {
        const clause = statement.importClause;
        if (clause?.isTypeOnly || (clause && !clause.name && clause.namedBindings &&
            ts.isNamedImports(clause.namedBindings) && clause.namedBindings.elements.every(el => el.isTypeOnly))) continue;
      } else if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue;
      const name = statement.moduleSpecifier?.text;
      if (!name?.startsWith('.')) continue;
      const target = path.relative(project, path.resolve(path.dirname(file), name)).split(path.sep).join('/');
      if (!target.startsWith('src/')) continue;
      if (area === 'cms/src' && target === 'src/components/map/editor') continue;
      forbidden.push(`${area}/${relative} -> ${target}`);
    }
  }
}
assert.deepEqual(forbidden, [], 'Move shared runtime dependencies into shared/, use only the public map editor interface in the CMS.');
console.log('Module boundaries: no runtime UI imports from shared or CMS outside the map editor interface.');
