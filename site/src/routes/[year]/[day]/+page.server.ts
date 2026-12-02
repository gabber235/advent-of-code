import { error } from '@sveltejs/kit';
import { solvedDays } from '#lib/server/days.js';
import { loadDay, loadYear } from '#lib/server/results.js';
import { highlight } from '#lib/server/highlight.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = solvedDays;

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
