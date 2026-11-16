import { loadEnvFile } from 'node:process';

export function loadProjectEnv() {
  try {
    loadEnvFile('.env.local');
  } catch (error) {
    if (!error || typeof error !== 'object' || Reflect.get(error, 'code') !== 'ENOENT') throw error;
  }
}
