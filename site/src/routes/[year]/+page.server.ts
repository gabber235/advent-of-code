import { error } from '@sveltejs/kit';
import { pageYears } from '#lib/server/days.js';
import { loadYear } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => pageYears().map((year) => ({ year: String(year) }));

export const load: PageServerLoad = ({ params }) => {
	const year = Number(params.year);
	if (!pageYears().includes(year)) error(404, `No results for ${params.year}`);
	return { year: loadYear(repoRoot, year) };
};
