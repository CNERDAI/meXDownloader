#!/usr/bin/env node
/**
 * Writes dist/build-version.json from package.json so production servers can
 * report the correct app version when package.json is not deployed.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const dist = join(root, 'dist');
if (!existsSync(dist)) {
  mkdirSync(dist, { recursive: true });
}
writeFileSync(
  join(dist, 'build-version.json'),
  `${JSON.stringify({ version: pkg.version })}\n`,
  'utf8',
);
console.log(`[write-build-version] dist/build-version.json -> ${pkg.version}`);
