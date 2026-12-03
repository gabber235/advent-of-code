import { error } from '@sveltejs/kit';
import { cardFacts, renderCard } from '#lib/server/card.js';
import { solvedDays } from '#lib/server/days.js';
import { loadDay, loadYear } from '#lib/server/results.js';
import { repoRoot } from '#lib/server/root.js';
import type { EntryGenerator, RequestHandler } from './$types';

// Endpoints do not inherit the layout's prerender option.
export const prerender = true;
export const entries: EntryGenerator = solvedDays;

export const GET: RequestHandler = async ({ params }) => {
	const year = Number(params.year);
	const number = Number(params.day);
	const day = loadDay(repoRoot, year, number);
	if (!day) error(404, `No results for ${params.year} day ${params.day}`);
	const png = await renderCard(cardFacts(day, loadYear(repoRoot, year).days[number - 1]));
	return new Response(png as BodyInit, { headers: { 'content-type': 'image/png' } });
};
