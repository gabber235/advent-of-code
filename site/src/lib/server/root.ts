import { resolve } from 'node:path';

/** The repository root, where `results/` and every year's sources live. The site builds from `site/`. */
export const repoRoot = resolve(process.env.AOC_ROOT ?? '..');
