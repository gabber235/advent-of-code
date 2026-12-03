import { describe, expect, it } from 'vitest';
import { Keymap, type Shortcut } from './keys.svelte';

const press = (key: string, more: Partial<KeyboardEvent> & { tag?: string } = {}) => {
	let prevented = false;
	const event = {
		key,
		metaKey: false,
		ctrlKey: false,
		altKey: false,
		shiftKey: false,
		defaultPrevented: false,
		target: more.tag ? { tagName: more.tag } : null,
		preventDefault: () => (prevented = true),
		...more
	} as unknown as KeyboardEvent;
	return { event, prevented: () => prevented };
};

const shortcut = (keys: string[], ran: string[], name: string, when?: () => boolean): Shortcut => ({
	keys,
	label: name,
	group: 'test',
	run: () => ran.push(name),
	when
});

describe('Keymap', () => {
	it('runs the newest matching shortcut and stops the browser default', () => {
		const map = new Keymap();
		const ran: string[] = [];
		map.add([shortcut(['['], ran, 'year')]);
		map.add([shortcut(['['], ran, 'day')]);
		const { event, prevented } = press('[');
		expect(map.handle(event)).toBe(true);
		expect(ran).toEqual(['day']);
		expect(prevented()).toBe(true);
	});

	it('skips a shortcut that does not apply now, in the keys and in the help', () => {
		const map = new Keymap();
		const ran: string[] = [];
		map.add([shortcut(['['], ran, 'year')]);
		map.add([shortcut(['['], ran, 'day', () => false)]);
		map.handle(press('[').event);
		expect(ran).toEqual(['year']);
		expect(map.active.map((s) => s.label)).toEqual(['year']);
	});

	it('leaves modified keys, form fields, and space on a focused button alone', () => {
		const map = new Keymap();
		const ran: string[] = [];
		map.add([shortcut(['f', ' '], ran, 'any')]);
		expect(map.handle(press('f', { metaKey: true }).event)).toBe(false);
		expect(map.handle(press('f', { tag: 'INPUT' }).event)).toBe(false);
		expect(map.handle(press(' ', { tag: 'BUTTON' }).event)).toBe(false);
		expect(map.handle(press('f', { tag: 'BUTTON' }).event)).toBe(true);
		expect(ran).toEqual(['any']);
	});

	it('takes a set away again', () => {
		const map = new Keymap();
		const ran: string[] = [];
		const remove = map.add([shortcut(['f'], ran, 'wide')]);
		remove();
		expect(map.handle(press('f').event)).toBe(false);
	});
});
