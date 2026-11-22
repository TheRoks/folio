import { readdir, readFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const baseline = JSON.parse(await readFile(resolve(root, 'eslint/comment-baseline.json'), 'utf8'));
const supported = new Set([
  '.css',
  '.sql',
  '.sh',
  '.yml',
  '.yaml',
  '.html',
  '.svg',
  '.json',
  '.jsonc',
  '.properties',
  '.toml',
  '.ini',
]);
const safeEnvironmentExamples = new Set(['.env.example', '.env.sample', '.env.template']);
const ignoredDirectories = new Set([
  '.git',
  '.next',
  '.vercel',
  'build',
  'coverage',
  'node_modules',
  'out',
]);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        return ignoredDirectories.has(entry.name) ? [] : listFiles(path);
      }
      return [path];
    }),
  );
  return nested.flat();
}

function scan(source, kind) {
  const found = [];
  let quote = '';
  let quoteEnd = '';
  let line = 1;
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    const next = source[index + 1];
    if (char === '\n') line++;
    if (quoteEnd) {
      if (source.startsWith(quoteEnd, index)) {
        index += quoteEnd.length - 1;
        quoteEnd = '';
      }
      continue;
    }
    if (quote) {
      if (char === '\\') {
        index++;
        continue;
      }
      if (char === quote) {
        if ((kind === 'sql' || kind === 'yaml') && source[index + 1] === quote) {
          index++;
          continue;
        }
        quote = '';
      }
      continue;
    }
    if (kind === 'sql' && char === '$') {
      const delimiter = source.slice(index).match(/^\$[A-Za-z_0-9]*\$/)?.[0];
      if (delimiter) {
        quoteEnd = delimiter;
        index += delimiter.length - 1;
        continue;
      }
    }
    if (char === '"' || char === "'" || ((kind === 'css' || kind === 'sh') && char === '`')) {
      quote = char;
      continue;
    }
    if (kind === 'html' && source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4);
      const stop = end === -1 ? source.length : end + 3;
      found.push({ line, raw: source.slice(index, stop).trim() });
      line += source.slice(index, stop).split('\n').length - 1;
      index = stop - 1;
      continue;
    }
    if (kind === 'css' && char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      const stop = end === -1 ? source.length : end + 2;
      found.push({ line, raw: source.slice(index, stop).trim() });
      line += source.slice(index, stop).split('\n').length - 1;
      index = stop - 1;
      continue;
    }
    if (kind === 'sql' && char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      const stop = end === -1 ? source.length : end + 2;
      found.push({ line, raw: source.slice(index, stop).trim() });
      line += source.slice(index, stop).split('\n').length - 1;
      index = stop - 1;
      continue;
    }
    if (kind === 'sql' && char === '-' && next === '-') {
      const end = source.indexOf('\n', index);
      const stop = end === -1 ? source.length : end;
      found.push({ line, raw: source.slice(index, stop).trim() });
      index = stop - 1;
      continue;
    }
    if (kind === 'jsonc' && char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      const stop = end === -1 ? source.length : end + 2;
      found.push({ line, raw: source.slice(index, stop).trim() });
      line += source.slice(index, stop).split('\n').length - 1;
      index = stop - 1;
      continue;
    }
    if (kind === 'jsonc' && char === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      const stop = end === -1 ? source.length : end;
      found.push({ line, raw: source.slice(index, stop).trim() });
      index = stop - 1;
      continue;
    }
    if ((kind === 'yaml' || kind === 'sh') && char === '#') {
      const previous = source[index - 1];
      if (kind === 'sh' && line === 1 && source.startsWith('#!', index)) continue;
      if (index === 0 || previous === '\n' || previous === '\r' || /\s/.test(previous ?? '')) {
        const end = source.indexOf('\n', index);
        const stop = end === -1 ? source.length : end;
        found.push({ line, raw: source.slice(index, stop).trim() });
        index = stop - 1;
      }
    }
  }
  return found;
}

function collect(source, kind, file) {
  const found = scan(source, kind);
  return found.map((comment) => ({ ...comment, file }));
}

const files = await listFiles(root);
const comments = [];
for (const path of files) {
  const file = relative(root, path).split('\\').join('/');
  const ext = file.slice(file.lastIndexOf('.'));
  if (supported.has(ext) || safeEnvironmentExamples.has(file)) {
    const kind =
      ext === '.css'
        ? 'css'
        : ext === '.sql'
          ? 'sql'
          : ext === '.sh'
            ? 'sh'
            : ext === '.html' || ext === '.svg'
              ? 'html'
              : ext === '.jsonc' || ext === '.json'
                ? 'jsonc'
                : 'yaml';
    comments.push(...collect(await readFile(path, 'utf8'), kind, file));
  }
}
const generatedTypes = await readFile(resolve(root, 'next-env.d.ts'), 'utf8');
for (const [index, line] of generatedTypes.split(/\r?\n/).entries()) {
  const raw = line.trim();
  if (raw.startsWith('//')) comments.push({ file: 'next-env.d.ts', line: index + 1, raw });
}

const actualCounts = new Map();
for (const comment of comments) {
  const fileCounts = actualCounts.get(comment.file) ?? new Map();
  fileCounts.set(comment.raw, (fileCounts.get(comment.raw) ?? 0) + 1);
  actualCounts.set(comment.file, fileCounts);
}
const violations = [];
for (const comment of comments) {
  const actual = actualCounts.get(comment.file)?.get(comment.raw) ?? 0;
  const allowed = (baseline[comment.file] ?? []).filter((value) => value === comment.raw).length;
  if (actual > allowed)
    violations.push({ ...comment, message: 'New code comments are disallowed.' });
}
for (const [file, values] of Object.entries(baseline)) {
  const actual = actualCounts.get(file) ?? new Map();
  const allowed = values.reduce(
    (counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1),
    new Map(),
  );
  for (const [raw, count] of allowed) {
    if (count > (actual.get(raw) ?? 0)) {
      violations.push({
        file,
        line: 0,
        raw,
        message: 'Remove this unused legacy comment from the comment baseline.',
      });
    }
  }
}
if (violations.length) {
  for (const comment of violations) {
    process.stderr.write(`${comment.file}:${comment.line}: ${comment.message}\n`);
  }
  process.exitCode = 1;
}
