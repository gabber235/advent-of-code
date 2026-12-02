import { loadYear, years } from './results.js';
import { repoRoot } from './root.js';

/** Every day with results, as route parameters: the pages and cards to prerender. */
export function solvedDays(): { year: string; day: string }[] {
	return years(repoRoot).flatMap((year) =>
		loadYear(repoRoot, year)
			.days.filter((d) => d.languages.length)
			.map((d) => ({ year: String(year), day: String(d.day) }))
	);
}
