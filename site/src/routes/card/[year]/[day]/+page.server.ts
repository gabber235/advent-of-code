import { error } from '@sveltejs/kit';
import { linkCardFacts } from '#lib/server/card.js';
import { solvedDays } from '#lib/server/days.js';
import { loadDay, loadYear } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = solvedDays;

export const load: PageServerLoad = ({ params }) => {
	const year = Number(params.year);
	const number = Number(params.day);
	const day = loadDay(repoRoot, year, number);
	if (!day) error(404, `No results for ${params.year} day ${params.day}`);
	return { facts: linkCardFacts(day, loadYear(repoRoot, year).days[number - 1]) };
};
