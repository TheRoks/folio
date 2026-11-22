import { spawnSync } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = resolve(scriptRoot, 'evals/coding-agent/tasks.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const args = process.argv.slice(2);
const command = args[0] ?? 'list';
const targetFlag = args.indexOf('--repo');
const targetRoot = resolve(targetFlag >= 0 ? (args[targetFlag + 1] ?? '') : process.cwd());

function usage() {
  process.stdout.write(
    'Usage: node scripts/coding-agent-evals.mjs list | run <task-id> | run --all [--repo <path>]\n',
  );
}

function listTasks() {
  for (const task of manifest.tasks) {
    process.stdout.write(`${task.id}\t${task.title}\t${task.tests.join(', ')}\n`);
  }
}

async function runChecks(tests, architecture) {
  if (tests.length > 0) {
    const result = spawnSync(process.execPath, ['--experimental-strip-types', '--test', ...tests], {
      cwd: targetRoot,
      stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) return result.status ?? 1;
  }
  if (architecture) {
    const result = spawnSync(
      process.execPath,
      [resolve(scriptRoot, 'scripts/check-architecture-boundaries.mjs')],
      {
        cwd: targetRoot,
        env: { ...process.env, FOLIO_EVAL_REPO: targetRoot },
        stdio: 'inherit',
      },
    );
    if (result.error) throw result.error;
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
}

try {
  await access(targetRoot);
  if (command === 'list') {
    listTasks();
  } else if (command === 'run') {
    const selected =
      args[1] === '--all' ? manifest.tasks : manifest.tasks.filter((task) => task.id === args[1]);
    if (selected.length === 0) {
      process.stderr.write(`Unknown task: ${args[1] ?? '(missing task id)'}\n`);
      usage();
      process.exitCode = 2;
    } else {
      const tests = [...new Set(selected.flatMap((task) => task.tests))];
      const architecture = selected.some((task) => task.architecture === true);
      for (const task of selected)
        process.stdout.write(`Running eval: ${task.id} — ${task.title}\n`);
      process.stdout.write(`Target worktree: ${targetRoot}\n`);
      process.exitCode = await runChecks(tests, architecture);
    }
  } else {
    usage();
    process.exitCode = 2;
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
