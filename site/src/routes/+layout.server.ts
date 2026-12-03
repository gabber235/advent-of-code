import { years } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';

export function load() {
	return { years: years(repoRoot) };
}
