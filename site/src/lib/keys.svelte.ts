/**
 * Keyboard shortcuts for the whole site. A component lists what its keys do with `shortcuts(...)`
 * while it is on screen; the layout listens on the window, runs the first match, and shows every
 * listed key in the `?` help, so the help can never drift from what the keys really do.
 */

import { untrack } from 'svelte';

export interface Shortcut {
	/** The `KeyboardEvent.key` values that run it, such as `'['`, `'f'` or `'ArrowRight'`. */
	keys: string[];
	/** What it does, a few words for the help. */
	label: string;
	/** The help's section, such as `day` or `replay`. */
	group: string;
	run: (event: KeyboardEvent) => void;
	/** Whether it applies right now; a shortcut that does not is left out of the help too. */
	when?: () => boolean;
}

const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Whether the site should leave this key alone: shortcuts with Cmd, Ctrl or Alt stay with the
 * browser, a form field keeps its typing, and a key a focused control already handled is done.
 */
export function leaveAlone(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'defaultPrevented' | 'target'>): boolean {
	if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return true;
	const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
	if (!target) return false;
	const tag = target.tagName ?? '';
	// A focused button or link keeps its own space and enter.
	if ((event.key === ' ' || event.key === 'Enter') && PRESSABLE.has(tag)) return true;
	return FIELDS.has(tag) || !!target.isContentEditable;
}

const PRESSABLE = new Set(['BUTTON', 'A', 'SUMMARY']);

/** The shortcuts that apply now, from every component on screen, newest first. */
export class Keymap {
	#sets = $state<Shortcut[][]>([]);

	get active(): Shortcut[] {
		return this.#sets.flat().filter((s) => s.when?.() ?? true);
	}

	/** Adds a set and returns how to take it away again. */
	add(set: Shortcut[]): () => void {
		this.#sets = [set, ...this.#sets];
		return () => (this.#sets = this.#sets.filter((s) => s !== set));
	}

	/** Runs the first shortcut for this key; returns whether one ran. */
	handle(event: KeyboardEvent): boolean {
		if (leaveAlone(event)) return false;
		const hit = this.active.find((s) => s.keys.includes(event.key));
		if (!hit) return false;
		event.preventDefault();
		hit.run(event);
		return true;
	}
}

export const keymap = new Keymap();

/** Lists a component's shortcuts while it is mounted; `get` may read state, and the list follows it. */
export function shortcuts(get: () => Shortcut[]) {
	$effect(() => {
		const set = get();
		// Adding reads the keymap's own list; untracked, so the effect follows only `get`.
		return untrack(() => keymap.add(set));
	});
}

/** How a key reads in the help: `→` for ArrowRight, `space` for ' '. */
export function keyName(key: string): string {
	return { ' ': 'space', ArrowRight: '→', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', Escape: 'esc', Home: 'home', End: 'end' }[key] ?? key;
}
