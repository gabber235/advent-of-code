/**
 * What the frames tool measures inside the page. `probe` runs in the browser, so it uses nothing from
 * this module's scope; capture.ts installs it as `window.__framesProbe`.
 *
 * Each call measures one or more scopes (the crop, or each kit demo): every element in it, by a label
 * that stays the same across calls. The light part (boxes, opacity, whether a geometry animation runs
 * on it) is cheap enough for every animation frame; `full` adds what the lint rules at rest need
 * (visible part after clips, text size and contrast, overflow, a paint signature).
 */

export type Rect4 = [x: number, y: number, width: number, height: number];

/** One element in one sample. */
export interface Node {
	b: Rect4;
	/** Opacity times every ancestor's. */
	o: number;
	/** 0 under `display: none` or `visibility: hidden`. */
	v: 0 | 1;
	/** 1 while an animation or transition of position or size runs on it or an ancestor. */
	a: 0 | 1;
	/** 1 when its back faces the viewer under `backface-visibility: hidden`. */
	f?: 1;
	/** 1 when an `overflow` ancestor or the viewport cuts all of it off. */
	c?: 1;
	/** 1 when it paints a box of its own: a shape, a background, a border or a shadow. */
	d?: 1;
	/**
	 * A hash of its text, for an element with text of its own or an inline one: when it changes, a
	 * change of size is the text changing, not the box moving. An inline run of blanks counts (a run
	 * of an ASCII scene's spaces), so a gap that grows by a cell is its text changing too.
	 */
	x?: number;
	/** For a drawn element, a hash of how it is painted (fill, stroke, colours, its own text). */
	p?: number;
}

/** What the rules at rest need of one element. */
export interface Full {
	/** The part not cut off by an `overflow` ancestor or the viewport; null when none of it is left. */
	clip: Rect4 | null;
	/** For an element with text of its own. */
	text?: {
		/** The box of its own text. */
		r: Rect4;
		/** Font size in px. */
		fs: number;
		/** Contrast against what is behind it, after opacity (1 to 21). */
		ratio: number;
		/** The first characters, to name it. */
		s: string;
	};
	/** Content larger than the box, in px, for a box with `overflow: visible`. */
	over?: [number, number];
	/** Everything about how it is painted, for drawn elements (shapes, filled boxes, text). */
	sig?: string;
	/** `data-region` and `data-in`. */
	region?: string;
	in?: string;
}

export interface ScopeProbe {
	name: string;
	box: Rect4 | null;
	nodes: Record<string, Node>;
	full?: Record<string, Full>;
	/** Labels seen for the first time, with their nearest measured ancestor. */
	parents: Record<string, string | null>;
}

/** One colour seen in the `--text` element. */
export interface Swatch {
	/** The letter that stands for it in the colour grid and the lists. */
	key: string;
	/** The resolved colour, `#rrggbb`. */
	hex: string;
	/** Its alpha times the element's opacity. */
	alpha: number;
	/** The site palette token (a custom property on `:root`) it is, or is nearest to. */
	token: string | null;
	/** True when the colour is exactly the token's. */
	exact: boolean;
	/** Characters (text) and elements (shapes) drawn in it. */
	chars: number;
	shapes: number;
	/** The scene tone it stands for (`extras scene`), when known. */
	tone?: string;
}

/** The colours of the `--text` element in one picture. */
export interface TextColours {
	swatches: Swatch[];
	/**
	 * For preformatted text (an ASCII scene, `white-space: pre`): the text again with each character
	 * replaced by its colour's key, so a line of it sits under the same line of text. Blanks stay blank.
	 */
	grid: string | null;
	/** Each element with text of its own outside the grid: its label, its first characters, its key. */
	texts: { el: string; s: string; key: string }[];
	/** Drawn elements (shapes, filled boxes) by kind and colour, with how many there are. */
	shapes: { el: string; key: string; count: number }[];
}

export interface Probe {
	scopes: ScopeProbe[];
	viewport: Rect4;
	within: Rect4 | null;
	crop: Rect4 | null;
	stage: Rect4 | null;
	text: string | null;
	/** With `--text`, in a full probe: the colours of the text element. */
	colours?: TextColours | null;
	/** Animations running (not paused or finished) right now. */
	running: number;
	/** When each animation on the page ends, in ms after it started; Infinity for endless ones. */
	ends: number[];
}

export interface ProbeArgs {
	scopes: { name: string; selector: string | null }[];
	/** Elements to measure inside each scope; null for every element in it. */
	watch: string | null;
	full: boolean;
	within: string | null;
	crop: string | null;
	stage: string | null;
	text: string | null;
}

export function probe(args: ProbeArgs): Probe {
	type Win = Window & { __framesLabels?: WeakMap<Element, string>; __framesTaken?: Set<string>; __framesColour?: Map<string, number[]> };
	const win = window as Win;
	const labels = (win.__framesLabels ??= new WeakMap());
	const taken = (win.__framesTaken ??= new Set());
	const LIMIT = 600;

	const describe = (el: Element) => {
		const id = el.id ? `#${el.id}` : '';
		const classes = [...el.classList].filter((c) => !c.startsWith('svelte-')).slice(0, 2).map((c) => `.${c}`).join('');
		return `${el.tagName.toLowerCase()}${id}${classes}`;
	};
	const fresh: Element[] = [];
	const labelOf = (el: Element) => {
		let label = labels.get(el);
		if (label) return label;
		const base = describe(el);
		label = base;
		for (let n = 2; taken.has(label); n++) label = `${base}#${n}`;
		taken.add(label);
		labels.set(el, label);
		fresh.push(el);
		return label;
	};
	const rect = (r: DOMRect | { x: number; y: number; width: number; height: number }): Rect4 => [r.x, r.y, r.width, r.height];

	// Elements an animation of position or size runs on right now (a frozen one counts while its time
	// is inside the animation).
	const GEOMETRY = /^(transform|translate|scale|rotate|width|height|minwidth|minheight|maxwidth|maxheight|inset.*|top|left|right|bottom|margin.*|padding.*|d|x|y|cx|cy|r|rx|ry|fontsize|gridtemplate.*|flex.*|offset.*)$/;
	const animations = document.getAnimations();
	const moving = new Set<Element>();
	for (const animation of animations) {
		const effect = animation.effect as KeyframeEffect | null;
		const target = effect?.target;
		if (!effect || !target) continue;
		const timing = effect.getComputedTiming();
		const local = Number(timing.localTime ?? -1);
		const start = Number(timing.delay ?? 0);
		const active = local >= start && local < start + Number(timing.activeDuration ?? 0);
		if (!active) continue;
		// Every keyframe also carries offset, computedOffset, easing and composite, which are not properties.
		const META = new Set(['offset', 'computedOffset', 'easing', 'composite']);
		const props = effect.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !META.has(p)));
		if ((animation as CSSTransition).transitionProperty) props.push((animation as CSSTransition).transitionProperty);
		if (props.some((p) => GEOMETRY.test(p.replace(/-/g, '').toLowerCase()))) moving.add(target);
	}
	const movingUp = new Map<Element, boolean>();
	const isMoving = (el: Element | null): boolean => {
		if (!el) return false;
		const known = movingUp.get(el);
		if (known !== undefined) return known;
		const value = moving.has(el) || isMoving(el.parentElement);
		movingUp.set(el, value);
		return value;
	};

	const styles = new Map<Element, CSSStyleDeclaration>();
	const style = (el: Element) => {
		let s = styles.get(el);
		if (!s) styles.set(el, (s = getComputedStyle(el)));
		return s;
	};
	const opacities = new Map<Element, number>();
	const opacity = (el: Element | null): number => {
		if (!el) return 1;
		const known = opacities.get(el);
		if (known !== undefined) return known;
		const value = Number(style(el).opacity) * opacity(el.parentElement);
		opacities.set(el, value);
		return value;
	};
	const shown = (el: Element) => {
		if (style(el).visibility === 'hidden') return false;
		for (let n: Element | null = el; n; n = n.parentElement) if (style(n).display === 'none') return false;
		return true;
	};

	// Full data helpers.
	const viewport: Rect4 = [0, 0, innerWidth, innerHeight];
	const meet = (a: Rect4, b: Rect4): Rect4 | null => {
		const x = Math.max(a[0], b[0]);
		const y = Math.max(a[1], b[1]);
		const w = Math.min(a[0] + a[2], b[0] + b[2]) - x;
		const h = Math.min(a[1] + a[3], b[1] + b[3]) - y;
		return w > 0.5 && h > 0.5 ? [x, y, w, h] : null;
	};
	// The area an element's ancestors let it paint into.
	const clips = new Map<Element, Rect4 | null>();
	const clipOf = (el: Element | null): Rect4 | null => {
		if (!el) return viewport;
		if (clips.has(el)) return clips.get(el)!;
		const parent = el.parentElement;
		let area = clipOf(parent);
		if (area && parent) {
			const s = style(parent);
			if (s.overflowX !== 'visible' || s.overflowY !== 'visible') area = meet(area, rect(parent.getBoundingClientRect()));
		}
		clips.set(el, area);
		return area;
	};
	const colours = (win.__framesColour ??= new Map());
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 1;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	const colour = (css: string): number[] => {
		let c = colours.get(css);
		if (!c) {
			ctx.clearRect(0, 0, 1, 1);
			ctx.fillStyle = '#000';
			ctx.fillStyle = css;
			ctx.fillRect(0, 0, 1, 1);
			const d = ctx.getImageData(0, 0, 1, 1).data;
			c = [d[0], d[1], d[2], d[3] / 255];
			colours.set(css, c);
		}
		return c;
	};
	const over = (top: number[], below: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3]));
	const behind = (el: Element): number[] => {
		const layers: number[][] = [];
		for (let n: Element | null = el; n; n = n.parentElement) {
			const c = colour(style(n).backgroundColor);
			if (c[3] > 0) layers.push(c);
			if (c[3] >= 1) break;
		}
		let base = colour(getComputedStyle(document.documentElement).backgroundColor);
		if (base[3] === 0) base = colour(getComputedStyle(document.body).backgroundColor);
		if (base[3] === 0) base = [0, 0, 0, 1];
		let out = base.slice(0, 3);
		for (const layer of layers.reverse()) out = over(layer, out);
		return out;
	};
	const lum = (c: number[]) => {
		const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
		return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
	};
	const SHAPES = new Set(['rect', 'circle', 'ellipse', 'line', 'path', 'polyline', 'polygon', 'text', 'use', 'image']);
	const paints = (el: Element, s: CSSStyleDeclaration) =>
		SHAPES.has(el.tagName.toLowerCase()) || colour(s.backgroundColor)[3] > 0 || (s.borderStyle !== 'none' && parseFloat(s.borderWidth) > 0) || s.boxShadow !== 'none';
	const hash = (text: string) => {
		let h = 0;
		for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
		return h;
	};
	/** How much larger than its own units an SVG element is drawn (a viewBox scales its text too). */
	const scaleOf = (el: Element) => {
		// HTML under a CSS scale (a zoomed Grid2D world's overlay) draws its type at the font size times the
		// scale: the drawn box over the layout box gives it.
		if (el instanceof HTMLElement) {
			const h = el.offsetHeight;
			return h > 0 ? el.getBoundingClientRect().height / h : 1;
		}
		if (!(el instanceof SVGGraphicsElement)) return 1;
		const m = el.getScreenCTM();
		return m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1;
	};

	const full = (el: Element, node: Node, root: Element, origin: Rect4): Full => {
		const out: Full = { clip: meet(node.b, clipOf(el) ?? [0, 0, 0, 0]) };
		const s = style(el);
		const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim());
		if (own.length) {
			const range = document.createRange();
			let box: Rect4 | null = null;
			for (const n of own) {
				range.selectNodeContents(n);
				const r = range.getBoundingClientRect();
				if (r.width === 0 && r.height === 0) continue;
				if (box) {
					const x = Math.min(box[0], r.x);
					const y = Math.min(box[1], r.y);
					box = [x, y, Math.max(box[0] + box[2], r.right) - x, Math.max(box[1] + box[3], r.bottom) - y];
				} else box = rect(r);
			}
			if (box) {
				const svg = el instanceof SVGElement;
				const fg = colour(svg ? s.fill : s.color);
				const bg = behind(el);
				const shown_ = over([fg[0], fg[1], fg[2], fg[3] * node.o], bg);
				const [hi, lo] = [lum(shown_), lum(bg)].sort((p, q) => q - p);
				// Transparent text is painted some other way (a gradient through background-clip: text),
				// which this cannot measure.
				const ratio = fg[3] < 0.05 ? 21 : (hi + 0.05) / (lo + 0.05);
				out.text = { r: box, fs: parseFloat(s.fontSize) * scaleOf(el), ratio, s: own.map((n) => n.textContent!.trim()).join(' ').slice(0, 24) };
			}
		}
		if (el instanceof HTMLElement && s.overflowX === 'visible' && s.overflowY === 'visible' && el.clientWidth > 0) {
			// Only the part an `overflow` ancestor (or the viewport) still shows: a strip wider than its box
			// inside a window that clips it is the window's business.
			const area = clipOf(el);
			const right = area ? area[0] + area[2] - (node.b[0] + node.b[2]) : 0;
			const below = area ? area[1] + area[3] - (node.b[1] + node.b[3]) : 0;
			const dx = Math.round(Math.min(el.scrollWidth - el.clientWidth, Math.max(0, right)));
			const dy = Math.round(Math.min(el.scrollHeight - el.clientHeight, Math.max(0, below)));
			if (dx > 2 || dy > 2) out.over = [dx, dy];
		}
		const filled = colour(s.backgroundColor)[3] > 0 || s.borderStyle !== 'none' || s.boxShadow !== 'none';
		if (SHAPES.has(el.tagName.toLowerCase()) || filled || own.length) {
			const r = (v: number) => Math.round(v * 2) / 2;
			// Relative to the scope, so the page reflowing a little is not a change, and with every
			// filter up to the scope, as a glow often sits on a parent group.
			const box = [node.b[0] - origin[0], node.b[1] - origin[1], node.b[2], node.b[3]].map(r).join(',');
			const filters: string[] = [];
			for (let n: Element | null = el; n && n !== root.parentElement; n = n.parentElement) if (style(n).filter !== 'none') filters.push(style(n).filter);
			out.sig = [box, node.o.toFixed(2), s.fill, s.stroke, s.color, s.backgroundColor, s.transform, filters.join(' '), el.getAttribute('d') ?? '', own.length ? el.textContent : ''].join('|');
		}
		const region = el.getAttribute('data-region');
		const inside = el.getAttribute('data-in');
		if (region) out.region = region;
		if (inside) out.in = inside;
		return out;
	};

	const scopes: ScopeProbe[] = args.scopes.map(({ name, selector }) => {
		const root = selector ? document.querySelector(selector) : document.body;
		if (!root) return { name, box: null, nodes: {}, parents: {} };
		const list = [root, ...(args.watch ? root.querySelectorAll(args.watch) : root.querySelectorAll('*'))].slice(0, LIMIT);
		const origin = rect(root.getBoundingClientRect());
		const nodes: Record<string, Node> = {};
		const fulls: Record<string, Full> = {};
		const before = fresh.length;
		for (const el of list) {
			const label = labelOf(el);
			const s = style(el);
			const node: Node = { b: rect(el.getBoundingClientRect()), o: opacity(el), v: shown(el) ? 1 : 0, a: isMoving(el) ? 1 : 0 };
			const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
			if (paints(el, s)) node.d = 1;
			if (node.d || own) node.p = hash([s.fill, s.stroke, s.color, s.backgroundColor, own ? el.textContent : ''].join('|'));
			if (own || (el instanceof HTMLElement && s.display === 'inline' && el.textContent)) node.x = hash(el.textContent!);
			const area = clipOf(el);
			if (!area || !meet(node.b, area)) node.c = 1;
			if (s.backfaceVisibility === 'hidden') {
				let matrix = new DOMMatrix();
				for (let n: Element | null = el; n; n = n.parentElement) {
					const t = style(n).transform;
					if (t && t !== 'none') matrix = new DOMMatrix(t).multiply(matrix);
				}
				if (matrix.m33 < 0) node.f = 1;
			}
			nodes[label] = node;
			if (args.full) fulls[label] = full(el, node, root, origin);
		}
		const parents: Record<string, string | null> = {};
		for (const el of fresh.slice(before)) {
			let up = el.parentElement;
			while (up && up !== root.parentElement && !labels.has(up)) up = up.parentElement;
			parents[labels.get(el)!] = up && labels.has(up) && up !== root.parentElement ? labels.get(up)! : null;
		}
		return { name, box: origin, nodes, full: args.full ? fulls : undefined, parents };
	});

	const one = (selector: string | null) => (selector ? document.querySelector(selector) : null);
	const cropEl = one(args.crop);
	const withinEl = one(args.within);
	const textEl = one(args.text);
	const stageEl = one(args.stage);

	// The colours of the text element, named by the site's palette tokens (custom properties on :root).
	const textColours = (root: Element): TextColours => {
		type Tokened = Win & { __framesTokens?: { name: string; c: number[] }[] };
		const tw = win as Tokened;
		if (!tw.__framesTokens) {
			const names = new Set<string>();
			for (const sheet of [...document.styleSheets]) {
				let rules: CSSRuleList;
				try {
					rules = sheet.cssRules;
				} catch {
					continue;
				}
				for (const rule of [...rules]) {
					if (!(rule instanceof CSSStyleRule) || !/(^|,)\s*(:root|html)\s*(,|$)/.test(rule.selectorText)) continue;
					for (const prop of [...rule.style]) if (prop.startsWith('--')) names.add(prop);
				}
			}
			const rootStyle = getComputedStyle(document.documentElement);
			tw.__framesTokens = [...names].flatMap((name) => {
				const value = rootStyle.getPropertyValue(name).trim();
				return value && CSS.supports('color', value) ? [{ name, c: colour(value) }] : [];
			});
		}
		const tokens = tw.__framesTokens;
		const hex2 = (v: number) => Math.round(v).toString(16).padStart(2, '0');
		const swatches: Swatch[] = [];
		const keyOf = (css: string, alpha: number) => {
			const c = colour(css);
			const a = Math.round(c[3] * alpha * 100) / 100;
			const hex = `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`;
			let found = swatches.find((s) => s.hex === hex && s.alpha === a);
			if (!found) {
				let best: { name: string; d: number } | null = null;
				for (const t of tokens) {
					const d = Math.hypot(t.c[0] - c[0], t.c[1] - c[1], t.c[2] - c[2]);
					if (t.c[3] >= 0.99 && (!best || d < best.d)) best = { name: t.name, d };
				}
				const near = best && best.d <= 48 ? best : null;
				const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
				found = { key: KEYS[swatches.length] ?? '?', hex, alpha: a, token: near?.name ?? null, exact: !!near && near.d < 1, chars: 0, shapes: 0 };
				swatches.push(found);
			}
			return found;
		};
		const ink = (el: Element) => {
			const s = style(el);
			return el instanceof SVGElement ? (s.fill !== 'none' ? s.fill : s.stroke) : s.color;
		};
		const pre = (el: Element) => style(el).whiteSpace.startsWith('pre') || style(el).whiteSpace === 'break-spaces';
		// Preformatted blocks: the root if it is one, else each outermost one inside it.
		const outermost = (el: Element) => {
			for (let up = el.parentElement; up && up !== root; up = up.parentElement) if (pre(up)) return false;
			return true;
		};
		const blocks = pre(root) ? [root] : [...root.querySelectorAll('*')].filter((el) => pre(el) && outermost(el) && shown(el) && (el as HTMLElement).innerText?.trim());
		const inBlock = (el: Element) => blocks.some((b) => b.contains(el));
		const grids: string[] = [];
		for (const block of blocks.slice(0, 8)) {
			let grid = '';
			const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				// Text the page does not render is not in the text dump either, so it is not in the grid.
				const el = n.parentElement!;
				if (!shown(el)) continue;
				let sw: Swatch | null = null;
				for (const ch of n.textContent!) {
					if (ch === '\n') grid += '\n';
					else if (/\s/.test(ch)) grid += ' ';
					else {
						sw ??= keyOf(ink(el), opacity(el));
						grid += sw.key;
						sw.chars++;
					}
				}
			}
			if (grid.trim()) grids.push(grid.replace(/\n$/, ''));
		}
		const texts: TextColours['texts'] = [];
		const shapes = new Map<string, { el: string; key: string; count: number }>();
		for (const el of [root, ...root.querySelectorAll('*')]) {
			if (inBlock(el) || !shown(el)) continue;
			const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim());
			const s = style(el);
			if (own.length) {
				const sw = keyOf(ink(el), opacity(el));
				const text = own.map((n) => n.textContent!.trim()).join(' ');
				sw.chars += text.length;
				if (texts.length < 80) texts.push({ el: labels.get(el) ?? describe(el), s: text.slice(0, 40), key: sw.key });
			} else if (paints(el, s)) {
				const css = el instanceof SVGElement ? ink(el) : colour(s.backgroundColor)[3] > 0 ? s.backgroundColor : s.borderStyle !== 'none' ? s.borderColor : s.color;
				const sw = keyOf(css, opacity(el));
				sw.shapes++;
				const kind = describe(el);
				const entry = shapes.get(`${kind} ${sw.key}`) ?? { el: kind, key: sw.key, count: 0 };
				entry.count++;
				shapes.set(`${kind} ${sw.key}`, entry);
			}
		}
		return { swatches, grid: grids.length ? grids.join('\n\n') : null, texts, shapes: [...shapes.values()].sort((a, b) => b.count - a.count).slice(0, 40) };
	};

	return {
		scopes,
		viewport,
		within: withinEl ? rect(withinEl.getBoundingClientRect()) : null,
		crop: cropEl ? rect(cropEl.getBoundingClientRect()) : null,
		stage: stageEl ? rect(stageEl.getBoundingClientRect()) : null,
		text: textEl ? (textEl as HTMLElement).innerText : null,
		colours: textEl && args.full ? textColours(textEl) : null,
		running: animations.filter((a) => a.playState === 'running').length,
		ends: animations.map((a) => Number(a.effect?.getComputedTiming().endTime ?? 0))
	};
}
