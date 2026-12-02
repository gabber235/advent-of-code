import { INPUTS, type InputName } from './trace';

/**
 * A replay deep link: `?step=N` opens the replay paused on step N (counted from 0, clamped to the
 * run), and `?input=example-1|example-2|mine` picks the input. Critics and the frames tool use it to
 * open an exact moment.
 */
export interface DeepLink {
	step: number | null;
	input: InputName | null;
}

export function readDeepLink(search: string | URLSearchParams): DeepLink {
	const params = typeof search === 'string' ? new URLSearchParams(search) : search;
	const rawStep = params.get('step');
	const step = rawStep !== null && /^\d+$/.test(rawStep.trim()) ? Number(rawStep) : null;
	const rawInput = params.get('input');
	const input = (INPUTS as readonly string[]).includes(rawInput ?? '') ? (rawInput as InputName) : null;
	return { step, input };
}

/** The deep link in the page's address, or none outside a browser (prerendering, tests). */
export function pageDeepLink(): DeepLink {
	return typeof location === 'undefined' ? { step: null, input: null } : readDeepLink(location.search);
}
