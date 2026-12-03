import { error } from '@sveltejs/kit';
import { loadYear, years } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => years(repoRoot).map((year) => ({ year: String(year) }));

export const load: PageServerLoad = ({ params }) => {
	const year = Number(params.year);
	if (!years(repoRoot).includes(year)) error(404, `No results for ${params.year}`);
	return { year: loadYear(repoRoot, year) };
};
