import { loadYear, years } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';

/** The front page shows the newest year. */
export function load() {
	const newest = years(repoRoot)[0];
	return { year: newest === undefined ? null : loadYear(repoRoot, newest) };
}
