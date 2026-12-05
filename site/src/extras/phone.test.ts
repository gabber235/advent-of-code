import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { stageSchedule, type StagePace } from '#lib/replay/stage/pace.js';
import { ADVANCE, PHONE, PHONE_TYPE, REDACT_GLYPH, textWidth, WHEEL } from '#lib/replay/stage/phone.js';
import { HIDDEN_WIDTH, isHidden } from '#lib/replay/timeline/redact.js';
import { isHue } from '#lib/replay/mark/hues.js';
import { forVersion, type Scripts, type StageStep } from '#lib/replay/stage/stage.js';
import { fitCount, fitLevel, FOLD_LEVEL, NAME_MAX, shorten } from '#lib/replay/stage/Watch.svelte';

/**
 * Every kit label of every staged replay fits its box on a 390 px phone (`PHONE`): the watch row, the
 * fold tag and the input switch, with each day's own names, values, inputs and folds. The kit's fit
 * rules keep a row inside its box by folding what does not fit (shorter names, folded entries, a `+N`
 * chip), but never below one entry, so one entry too wide for the phone, or a tag or switch with no
 * shorter form, would still be cut: this fails first. Text widths come from the fonts' own metrics.
 */
interface Run {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
const stagings = import.meta.glob<{ default?: Scripts; pace?: StagePace }>('./*/*/staging.ts', { eager: true });
const traces = import.meta.glob<{ input: string; runs: Run[] }>('./*/*/trace-*.json', { eager: true, import: 'default' });

const days = Object.entries(stagings).map(([path, mod]) => {
	const day = path.split('/').slice(1, 3).join('/');
	const files = Object.entries(traces).filter(([p]) => p.startsWith(`./${day}/`));
	const runs = files.flatMap(([, t]) =>
		[...new Set(t.runs.map((r) => r.version))].map((version) => ({
			input: t.input,
			version,
			steps: t.runs
				.filter((r) => r.version === version)
				.sort((a, b) => a.part - b.part)
				.flatMap((r) => r.steps.map((s): StageStep => ({ part: r.part, line: s.line, data: s.data })))
		}))
	);
	return { day, mod, runs, inputs: files.map(([, t]) => t.input) };
});

/** A glyph's advance over the em, read from a woff font file (`hhea.advanceWidthMax` over `head.unitsPerEm`; both fonts are monospaced). */
function advance(file: string): number {
	const b = readFileSync(new URL(`../../node_modules/@fontsource/${file}`, import.meta.url));
	const table = (tag: string) => {
		for (let i = 0; i < b.readUInt16BE(12); i++) {
			const o = 44 + i * 20;
			if (b.toString('latin1', o, o + 4) !== tag) continue;
			const [off, comp, orig] = [b.readUInt32BE(o + 4), b.readUInt32BE(o + 8), b.readUInt32BE(o + 12)];
			const raw = b.subarray(off, off + comp);
			return comp < orig ? inflateSync(raw) : raw;
		}
		throw new Error(`no ${tag} in ${file}`);
	};
	return table('hhea').readUInt16BE(10) / table('head').readUInt16BE(18);
}

/**
 * A watched value as the kit draws it by default (`WatchValue`): a number on odometer wheels, a list or
 * map by its size, else its text; on the developer's input a hidden value (or a withheld null) is a
 * `Redact` block. Only widths are taken, never a value.
 */
function valueWidth(v: unknown, mine: boolean): number {
	if (isHidden(v) || (mine && v === null)) return (isHidden(v) ? v.width : HIDDEN_WIDTH) * REDACT_GLYPH * PHONE_TYPE.value;
	if (typeof v === 'number') return String(Math.round(Math.abs(v))).length * (WHEEL.share * PHONE_TYPE.counter + WHEEL.gap) + (v < 0 ? textWidth('-', PHONE_TYPE.counter, 'pixel') : 0);
	// A hue's chip (18 px with its border), taken with its name beside it (`named`), the wider form.
	if (isHue(v)) return 20 + 6 + textWidth(v, PHONE_TYPE.value, 'pixel');
	const text = Array.isArray(v) ? `List(${v.length})` : v && typeof v === 'object' ? `Map(${Object.keys(v).length})` : String(v);
	return textWidth(text, PHONE_TYPE.value, 'pixel');
}

/** The `+N` chip: its widest text, padding and border (`Watch`). */
const CHIP = textWidth('+00', PHONE_TYPE.value, 'pixel') + 12;
/** The gap between watch entries on a phone. */
const GAP = 18;

describe('the phone box measures what the fonts draw', () => {
	it('takes each font’s advance from its font file', () => {
		expect(advance('vt323/files/vt323-latin-400-normal.woff')).toBe(ADVANCE.pixel);
		expect(advance('ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff')).toBe(ADVANCE.mono);
	});
});

describe('every kit label fits its box at 390 px', () => {
	for (const { day, mod, runs, inputs } of days) {
		if (!mod.default) continue;
		describe(day, () => {
			it('the watch: every entry fits the row on its own, with the `+N` chip beside it', () => {
				const wide: string[] = [];
				for (const { input, version, steps } of runs) {
					for (const p of forVersion(mod.default!, version).phases) {
						for (const w of p.watch) {
							const name = typeof w === 'string' ? w : w.name;
							const values = steps.filter((s) => s.part === p.part && name in s.data).map((s) => valueWidth(s.data[name], input === 'mine'));
							const width = Math.max(textWidth(shorten(name, 5), PHONE_TYPE.name, 'mono'), ...values, 0);
							if (width + GAP + CHIP > PHONE.content) wide.push(`${input} v${version} ${p.title}: \`${name}\` is ${Math.round(width)} px`);
						}
					}
				}
				expect(wide).toEqual([]);
			});

			it('the watch: each phase’s whole row, as the fit rules lay it out, stays inside the row', () => {
				const over: string[] = [];
				for (const { input, version, steps } of runs) {
					for (const p of forVersion(mod.default!, version).phases) {
						const entries = p.watch.map((w) => (typeof w === 'string' ? { name: w, fold: false } : { name: w.name, fold: !!w.fold }));
						const value = (name: string) => Math.max(0, ...steps.filter((s) => s.part === p.part && name in s.data).map((s) => valueWidth(s.data[name], input === 'mine')));
						const pool = (l: number) => (l >= FOLD_LEVEL ? entries.filter((e) => !e.fold) : entries);
						const width = (name: string, l: number) => Math.max(textWidth(shorten(name, NAME_MAX[l]), PHONE_TYPE.name, 'mono'), value(name));
						const need = (l: number) => pool(l).reduce((s, e, i) => s + width(e.name, l) + (i ? GAP : 0), 0);
						const level = fitLevel(PHONE.content, need);
						const widths = pool(level).map((e) => width(e.name, level));
						const keep = fitCount(widths, PHONE.content, GAP, CHIP);
						const row = widths.slice(0, keep).reduce((s, w, i) => s + w + (i ? GAP : 0), 0) + (keep < widths.length ? GAP + CHIP : 0);
						if (row > PHONE.content) over.push(`${input} v${version} ${p.title}: ${Math.round(row)} px`);
					}
				}
				expect(over).toEqual([]);
			});

			it('the fold tag: its long form fits the floor', () => {
				let most = 0;
				for (const { version, steps } of runs) most = Math.max(most, ...stageSchedule(forVersion(mod.default!, version), steps, mod.pace ?? {}, { version }).fold);
				// The glyph and its gap, the text, the padding and the border; 8 px clear of each edge.
				const tag = 14 + 7 + textWidth(`skipping ${most} rounds`, PHONE_TYPE.tag, 'pixel') + 18 + 2;
				expect(tag).toBeLessThanOrEqual(PHONE.floor - 16);
			});

			it('the input switch: its folded form fits the row', () => {
				const examples = inputs.filter((i) => i !== 'mine');
				const choice = (text: string) => 24 + textWidth(text, PHONE_TYPE.choice, 'pixel');
				const label = (i: string) => (examples.length > 2 ? i.slice('example-'.length) : examples.length > 1 ? i.replace('-', ' ') : 'example');
				const longest = Math.max(...examples.map((i) => [...label(i)].length));
				const mine = inputs.includes('mine') ? choice('mine') : 0;
				// Folded: an arrow each side, the example shown and the developer's input; or, with two examples or
				// fewer, the whole row, which never folds.
				const arrow = 16 + textWidth('‹', PHONE_TYPE.choice, 'pixel') + 2;
				const width = examples.length > 2 ? 2 * arrow + 8 + 2 + choice(`ex ${'0'.repeat(longest)}`) + mine : 2 + examples.reduce((s, i) => s + choice(label(i)), 0) + mine;
				expect(width).toBeLessThanOrEqual(PHONE.content);
			});
		});
	}
});
