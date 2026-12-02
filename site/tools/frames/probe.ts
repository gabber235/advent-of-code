/**
 * What the frames tool measures inside the page. `probe` runs in the browser, so it uses nothing from
 * this module's scope; capture.ts installs it as `window.__framesProbe`.
 */
import type { Box, Look } from './report.ts';

export interface ProbeArgs {
	/** Elements to watch, or null to watch every element an animation runs on. */
	watch: string | null;
	within: string | null;
	crop: string | null;
	text: string | null;
}

export interface Probe {
	looks: Record<string, Look | null>;
	within: Box | null;
	crop: Box | null;
	text: string | null;
	/** Animations running (not paused or finished) right now. */
	running: number;
	/** When each animation on the page ends, in ms after it started; Infinity for endless ones. */
	ends: number[];
}

export function probe(args: ProbeArgs): Probe {
	type Win = Window & { __framesWatched?: Map<Element, string> };
	const win = window as Win;
	const watched = (win.__framesWatched ??= new Map());

	const describe = (el: Element) => {
		const id = el.id ? `#${el.id}` : '';
		const classes = [...el.classList].filter((c) => !c.startsWith('svelte-')).slice(0, 2).map((c) => `.${c}`).join('');
		return `${el.tagName.toLowerCase()}${id}${classes}`;
	};
	const remember = (el: Element) => {
		if (watched.has(el)) return;
		const base = describe(el);
		const taken = new Set(watched.values());
		let label = base;
		for (let n = 2; taken.has(label); n++) label = `${base}#${n}`;
		watched.set(el, label);
	};

	const animations = document.getAnimations();
	if (args.watch) document.querySelectorAll(args.watch).forEach(remember);
	else
		for (const animation of animations) {
			const target = (animation.effect as KeyframeEffect | null)?.target;
			if (target) remember(target);
		}

	const box = (el: Element | null): Box | null => {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		return { x: r.x, y: r.y, width: r.width, height: r.height };
	};

	const look = (el: Element): Look | null => {
		if (!el.isConnected) return null;
		const style = getComputedStyle(el);
		let opacity = 1;
		let visible = style.visibility !== 'hidden';
		let matrix = new DOMMatrix();
		for (let node: Element | null = el; node; node = node.parentElement) {
			const s = node === el ? style : getComputedStyle(node);
			opacity *= Number(s.opacity);
			if (s.display === 'none') visible = false;
			if (s.transform && s.transform !== 'none') matrix = new DOMMatrix(s.transform).multiply(matrix);
		}
		// The element's own z axis after every transform up the tree: pointing away means its back shows.
		const facingAway = style.backfaceVisibility === 'hidden' ? matrix.m33 < 0 : null;
		return { box: box(el)!, opacity, visible, facingAway };
	};

	const looks: Record<string, Look | null> = {};
	for (const [el, label] of watched) looks[label] = look(el);

	const cropEl = args.crop ? document.querySelector(args.crop) : null;
	const textEl = args.text ? document.querySelector(args.text) : null;
	return {
		looks,
		within: box(args.within ? document.querySelector(args.within) : null),
		crop: box(cropEl),
		text: textEl ? (textEl as HTMLElement).innerText : null,
		running: animations.filter((a) => a.playState === 'running').length,
		ends: animations.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0))
	};
}
