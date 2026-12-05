import { isInputName, type InputName } from './trace';

/**
 * A replay deep link: `?step=N` opens the replay paused on step N (counted from 0, clamped to the
 * run), `?input=example-N|mine` picks the input, and `?version=N` shows that version of the code, whose
 * traces the replay plays (the newest traced one when N was not traced). Critics and `extras frames`
 * use it to open an exact moment.
 */
export interface DeepLink {
	step: number | null;
	input: InputName | null;
	version: number | null;
}

const count = (raw: string | null) => (raw !== null && /^\d+$/.test(raw.trim()) ? Number(raw) : null);

export function readDeepLink(search: string | URLSearchParams): DeepLink {
	const params = typeof search === 'string' ? new URLSearchParams(search) : search;
	const rawInput = params.get('input');
	const input = rawInput !== null && isInputName(rawInput) ? rawInput : null;
	return { step: count(params.get('step')), input, version: count(params.get('version')) };
}

/** The deep link in the page's address, or none outside a browser (prerendering, tests). */
export function pageDeepLink(): DeepLink {
	return typeof location === 'undefined' ? { step: null, input: null, version: null } : readDeepLink(location.search);
}

/** True when the link names anything for the replay, so the page opens on it. */
export const linksReplay = (link: DeepLink) => link.step !== null || link.input !== null || link.version !== null;
