/**
 * Syntax gate: runs `node --check` on every JavaScript module in the project.
 *
 * This catches parse errors across the whole source tree (including files that
 * only run in the browser and are never imported by the test suite) before the
 * unit tests run. Exits non-zero on the first failure.
 */

import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SKIP = new Set(['node_modules', '.git', '.venv']);

/**
 * Recursively collect .js files under a directory.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function collect(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collect(full)));
    } else if (entry.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

const files = await collect(ROOT);
let failed = 0;

for (const file of files) {
  try {
    await run(process.execPath, ['--check', file]);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${file.replace(ROOT + '/', '')}`);
    console.error(error.stderr || error.message);
  }
}

if (failed) {
  console.error(`\n${failed} file(s) failed the syntax check.`);
  process.exit(1);
}
console.log(`✓ ${files.length} module(s) passed node --check`);
