import { spawnSync } from 'node:child_process';

function runPnpm(args) {
  const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const result = spawnSync(command, args, { stdio: 'inherit', env: process.env });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.env.VERCEL_ENV === 'production') {
  console.log('Applying pending production database migrations.');
  runPnpm(['db:migrate']);
} else {
  console.log(`Skipping production migrations for ${process.env.VERCEL_ENV ?? 'local'} build.`);
}

runPnpm(['build']);
