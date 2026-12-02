import { error } from '@sveltejs/kit';
import { loadDay, loadYear, years } from '#lib/server/results.js';
import { highlight } from '#lib/server/highlight.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () =>
	years(repoRoot).flatMap((year) =>
		loadYear(repoRoot, year)
			.days.filter((d) => d.languages.length)
			.map((d) => ({ year: String(year), day: String(d.day) }))
	);

export const load: PageServerLoad = async ({ params }) => {
	const day = loadDay(repoRoot, Number(params.year), Number(params.day));
	if (!day) error(404, `No results for ${params.year} day ${params.day}`);
	const solutions = await Promise.all(
		day.solutions.map(async (solution) => ({
			...solution,
			versions: await Promise.all(solution.versions.map(async (v) => ({ ...v, html: await highlight(v.code, solution.language) })))
		}))
	);
	return { day: { ...day, solutions }, year: loadYear(repoRoot, day.year) };
};
