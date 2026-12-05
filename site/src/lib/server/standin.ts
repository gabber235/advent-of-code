import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { daysIn, years, type Day, type PartResult, type Solution } from './results.js';

/**
 * Stand-in day pages for the extras preview. A day page only prerenders for a day with benchmark
 * results, so while a day's extras are being made (its results come later, from the developer's
 * benchmark run) the makers and critics could not watch its replay, emblem or unwrap. The extras
 * preview's own build (`extras serve`, which every capture uses; `site/tools/extras/serve.ts`) sets
 * `EXTRAS_STANDIN=1`, and then a day with extras or a solution but no results file gets a page built
 * from the solution files on disk, with no timings. Nothing is written into `results/`, and the
 * site's own build (`site-build`, the deploy) never sets the variable, so it publishes what it did.
 */
export const STANDIN_ENV = 'EXTRAS_STANDIN';

export const standinOn = (env: Record<string, string | undefined> = process.env) => env[STANDIN_ENV] === '1';

/** The results `language` of a solution file, by its extension. */
const LANGUAGES: Record<string, string> = { kt: 'kotlin', rs: 'rust', go: 'go', ts: 'typescript', py: 'python' };

const pad = (day: number) => String(day).padStart(2, '0');

const hasResults = (root: string, year: number, day: number) => existsSync(join(root, 'results', String(year), `day${pad(day)}.json`));

const list = (dir: string): string[] => {
	try {
		return readdirSync(dir);
	} catch {
		return [];
	}
};

/** The day's extras folder holds something (a story, a plan, a piece). */
const hasExtras = (root: string, year: number, day: number) => list(join(root, 'site', 'src', 'extras', String(year), String(day))).length > 0;

/**
 * The solution files of a day, as a year's harness lays them out: `<year>/days/dayNN/DayNN.<ext>` is
 * version 1 and `<year>/days/dayNN/vK/DayNN.<ext>` version K. Paths are from the repository root.
 */
export function solutionFiles(root: string, year: number, day: number): { version: number; language: string; source: string }[] {
	const folder = join(String(year), 'days', `day${pad(day)}`);
	const own = (dir: string) => list(join(root, dir)).filter((name) => new RegExp(`^Day${pad(day)}\\.(\\w+)$`).test(name) && LANGUAGES[name.split('.').pop()!]);
	const found = own(folder).map((name) => ({ version: 1, language: LANGUAGES[name.split('.').pop()!], source: join(folder, name) }));
	for (const sub of list(join(root, folder))) {
		const match = /^v(\d+)$/.exec(sub);
		if (!match || !statSync(join(root, folder, sub)).isDirectory()) continue;
		for (const name of own(join(folder, sub))) found.push({ version: Number(match[1]), language: LANGUAGES[name.split('.').pop()!], source: join(folder, sub, name) });
	}
	return found.sort((a, b) => a.version - b.version);
}

/** The years a stand-in could be made for: those with results, extras or a days folder. */
function candidateYears(root: string): number[] {
	const named = [...list(root), ...list(join(root, 'site', 'src', 'extras'))].filter((name) => /^\d{4}$/.test(name)).map(Number);
	return [...new Set([...years(root), ...named])].sort((a, b) => b - a);
}

/** Every day with extras or a solution but no results file, as route parameters. */
export function standinDays(root: string): { year: string; day: string }[] {
	return candidateYears(root).flatMap((year) =>
		Array.from({ length: daysIn(year) }, (_, i) => i + 1)
			.filter((day) => !hasResults(root, year, day) && (hasExtras(root, year, day) || solutionFiles(root, year, day).length > 0))
			.map((day) => ({ year: String(year), day: String(day) }))
	);
}

/** The years with a stand-in day and no results, whose year page the stand-in links to. */
export const standinYears = (root: string): number[] => [...new Set(standinDays(root).map((d) => Number(d.year)))].filter((y) => !years(root).includes(y));

const UNTIMED: PartResult[] = [
	{ part: 1, status: 'todo' },
	{ part: 2, status: 'todo' }
];

/** A day page's data for a day with no results: its solution files, each part not timed yet. */
export function standinDay(root: string, year: number, day: number): Day | null {
	if (day < 1 || day > daysIn(year) || hasResults(root, year, day)) return null;
	const files = solutionFiles(root, year, day);
	if (!files.length && !hasExtras(root, year, day)) return null;
	const byLanguage = new Map<string, Solution>();
	for (const file of files) {
		const solution = byLanguage.get(file.language) ?? { id: file.language, language: file.language, versions: [], speedup: { 1: null, 2: null } };
		solution.versions.push({ version: file.version, source: file.source, parts: UNTIMED, code: readFileSync(join(root, file.source), 'utf8') });
		byLanguage.set(file.language, solution);
	}
	const solutions = byLanguage.size
		? [...byLanguage.values()]
		: [{ id: 'none', language: 'none', versions: [{ version: 1, source: '', parts: UNTIMED, code: '// No solution yet: this page stands in for the extras preview.\n' }], speedup: { 1: null, 2: null } }];
	return { year, day, run: { at: '', runtime: 'no benchmark yet' }, solutions, standin: true };
}
