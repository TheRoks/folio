import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const scriptRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(process.env['FOLIO_EVAL_REPO'] ?? scriptRoot);
const violations = [];

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? sourceFiles(path)
        : /\.(?:mjs|ts|tsx)$/.test(entry.name)
          ? [path]
          : [];
    }),
  );
  return nested.flat();
}

function importedModules(sourceFile) {
  const values = [];
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      values.push({ node, specifier: node.moduleSpecifier.text });
    }
    if (
      ts.isCallExpression(node) &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0]) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      values.push({ node, specifier: node.arguments[0].text });
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return values;
}

function forbidden(area, specifier, file) {
  const normalized = specifier.replaceAll('\\', '/');
  const target = normalized.startsWith('.') ? resolve(dirname(file), normalized) : normalized;
  const targetsApp = target === 'app' || target.includes('/app/') || target.startsWith('@/app/');
  const targetsInfrastructure =
    target.includes('/infrastructure/') || target.startsWith('@/lib/infrastructure/');
  const targetsApplication =
    target.includes('/application/') || target.startsWith('@/lib/application/');
  const targetsContracts = target.includes('/contracts/') || target.startsWith('@/lib/contracts/');
  const frameworkOrDriver =
    /^(?:next(?:\/|$)|react(?:\/|$)|pg(?:\/|$)|rss-parser(?:\/|$)|sax(?:\/|$)|sanitize-html(?:\/|$)|node:)/.test(
      normalized,
    );
  return area === 'domain'
    ? targetsApp ||
        targetsInfrastructure ||
        targetsApplication ||
        targetsContracts ||
        frameworkOrDriver
    : targetsApp ||
        targetsInfrastructure ||
        /^(?:next(?:\/|$)|pg(?:\/|$)|rss-parser(?:\/|$)|sax(?:\/|$)|sanitize-html(?:\/|$))/.test(
          normalized,
        );
}

for (const area of ['domain', 'application']) {
  const directory = resolve(root, 'lib', area);
  for (const file of await sourceFiles(directory)) {
    const text = await readFile(file, 'utf8');
    const sourceFile = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx')
        ? ts.ScriptKind.TSX
        : file.endsWith('.mjs')
          ? ts.ScriptKind.JS
          : ts.ScriptKind.TS,
    );
    for (const { node, specifier } of importedModules(sourceFile)) {
      if (forbidden(area, specifier, file)) {
        const location = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        violations.push({
          file: relative(root, file).split(sep).join('/'),
          line: location.line + 1,
          specifier,
        });
      }
    }
  }
}

if (violations.length > 0) {
  for (const item of violations) {
    process.stderr.write(
      `${item.file}:${item.line}: ${item.specifier} crosses the ${item.file.startsWith('lib/domain/') ? 'domain' : 'application'} boundary.\n`,
    );
  }
  process.exitCode = 1;
} else {
  process.stdout.write('Domain and application import boundaries are clean.\n');
}
