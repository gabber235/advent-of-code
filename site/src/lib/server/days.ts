import { loadDay, loadYear, years, type Day } from './results.js';
import { repoRoot } from './root.js';
import { standinDay, standinDays, standinOn, standinYears } from './standin.js';

/** Every day with results, as route parameters: the pages and cards to prerender. */
export function solvedDays(): { year: string; day: string }[] {
	return years(repoRoot).flatMap((year) =>
		loadYear(repoRoot, year)
			.days.filter((d) => d.languages.length)
			.map((d) => ({ year: String(year), day: String(d.day) }))
	);
}

/** The day pages to prerender: every solved day, and in the extras preview a stand-in for every day with extras or a solution (`standin.ts`). */
export function pageDays(env = process.env): { year: string; day: string }[] {
	return standinOn(env) ? [...solvedDays(), ...standinDays(repoRoot)] : solvedDays();
}

/** A day page's data: its results, or in the extras preview a stand-in. */
export function pageDay(year: number, day: number, env = process.env): Day | null {
	return loadDay(repoRoot, year, day) ?? (standinOn(env) ? standinDay(repoRoot, year, day) : null);
}

/** The year pages to prerender: every year with results, and in the extras preview the years of stand-in days. */
export function pageYears(env = process.env): number[] {
	return standinOn(env) ? [...years(repoRoot), ...standinYears(repoRoot)].sort((a, b) => b - a) : years(repoRoot);
}
