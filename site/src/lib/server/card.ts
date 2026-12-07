import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { iconPath, type IconName } from '#lib/icons.js';
import { fastestVersion } from '#lib/bench.js';
import { formatBytes, formatDuration } from '#lib/format.js';
import { host } from '#lib/site.js';
import type { Day, DaySummary, PartNumber } from './results.js';

/**
 * The link preview card of a day (Open Graph image, as Discord and others show it), drawn at build
 * time with Satori and resvg. It runs only while prerendering, so neither ships to Cloudflare.
 */

export interface CardFacts {
	year: number;
	/** Two digits, as the card shows it. */
	day: string;
	stars: number;
	total: string | null;
	speedup: string | null;
	languages: string;
	url: string;
}

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

export function cardFacts(day: Day, summary: DaySummary): CardFacts {
	const speedups = day.solutions.flatMap((s) => [s.speedup[1], s.speedup[2]]).filter((x): x is number => x !== null && x > 1.05);
	const best = speedups.length ? Math.max(...speedups) : null;
	return {
		year: day.year,
		day: String(day.day).padStart(2, '0'),
		stars: summary.stars,
		total: summary.totalNs === null ? null : formatDuration(summary.totalNs),
		speedup: best === null ? null : `${best.toFixed(best < 10 ? 1 : 0)}x faster than v1`,
		languages: day.solutions.map((s) => s.language).join(' · '),
		url: `${host}/${day.year}/${day.day}`
	};
}

/** What the animated card (`/card/<year>/<day>`, `LinkCard.svelte`) says about a day. */
export interface LinkCardFacts {
	year: number;
	day: number;
	stars: number;
	/** Each a short label and its value; a stat the results lack is left out. */
	stats: { label: string; value: string }[];
	languages: string;
	url: string;
}

/**
 * The animated card's facts: the stats of the version the day page opens on (the first solution's
 * fastest), each part's median and the memory both parts allocate per run.
 */
export function linkCardFacts(day: Day, summary: DaySummary): LinkCardFacts {
	const solution = day.solutions[0];
	const version = solution?.versions.find((v) => v.version === fastestVersion(solution.versions));
	const timed = (part: PartNumber) => {
		const result = version?.parts.find((p) => p.part === part);
		return result?.status === 'timed' ? result : null;
	};
	const stats: LinkCardFacts['stats'] = [];
	for (const part of [1, 2] as const) {
		const result = timed(part);
		if (result) stats.push({ label: `part ${part}`, value: formatDuration(result.median_ns) });
	}
	const allocs = [timed(1)?.alloc_bytes, timed(2)?.alloc_bytes].filter((b): b is number => typeof b === 'number');
	if (allocs.length) stats.push({ label: 'memory', value: formatBytes(allocs.reduce((a, b) => a + b, 0)) });
	return {
		year: day.year,
		day: day.day,
		stars: summary.stars,
		stats,
		languages: day.solutions.map((s) => s.language).join(' · '),
		url: `${host}/${day.year}/${day.day}`
	};
}

/** The Aurora palette; the same colors as the variables in aurora.css. */
const color = {
	text: '#8dffc0',
	dim: '#2f7a63',
	glow: 'rgba(110,255,190,0.55)',
	cool: ['#7dffa8', '#4fe3d0', '#9ad8ff'],
	warm: ['#ffe27a', '#ff9f5a'],
	red: ['#ff7a7a', '#ff4f8b']
};

const require = createRequire(import.meta.url);
const font = readFileSync(require.resolve('@fontsource/vt323/files/vt323-latin-400-normal.woff'));

export async function renderCard(facts: CardFacts): Promise<Uint8Array> {
	const svg = await satori(card(facts) as never, {
		width: CARD_WIDTH,
		height: CARD_HEIGHT,
		fonts: [{ name: 'VT323', data: font, weight: 400, style: 'normal' }]
	});
	return new Resvg(svg).render().asPng();
}

/** A Satori element; Satori takes the same shape React elements have. */
interface Node {
	type: string;
	props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown };
}

function h(type: string, style: Record<string, unknown>, ...children: unknown[]): Node {
	return { type, props: { style: { display: 'flex', ...style }, children: children.length === 1 ? children[0] : children } };
}

function gradient(stops: string[]) {
	return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/**
 * Gradient text with a glow. Satori clips a text shadow together with a clipped background, so a
 * solid copy carries the glow and the gradient copy sits on top of it.
 */
function glowText(text: string, stops: string[], style: Record<string, unknown>): Node {
	return h(
		'div',
		{ position: 'relative', ...style },
		h('div', { color: stops[0], textShadow: `0 0 12px ${color.glow}` }, text),
		h('div', { position: 'absolute', left: 0, top: 0, backgroundImage: gradient(stops), backgroundClip: 'text', color: 'transparent' }, text)
	);
}

/** A pixel icon as an SVG image with a gradient fill and a soft glow. */
function icon(name: IconName, stops: string[], size: number): Node {
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 13 13" width="${size}" height="${size}" shape-rendering="crispEdges">` +
		`<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="1" stop-color="${stops.at(-1)}"/></linearGradient>` +
		`<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.6"/></filter></defs>` +
		`<path d="${iconPath(name)}" fill="${stops[0]}" opacity="0.6" filter="url(#b)"/><path d="${iconPath(name)}" fill="url(#g)"/></svg>`;
	return { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, width: size, height: size } };
}

function card(facts: CardFacts): Node {
	const stats: Node[] = [];
	if (facts.total) stats.push(h('div', { alignItems: 'center', gap: 12 }, icon('clock', color.warm, 40), glowText(facts.total, color.warm, {})));
	if (facts.speedup) stats.push(h('div', { alignItems: 'center', gap: 12 }, icon('bolt', color.red, 40), glowText(facts.speedup, color.red, {})));

	// The canvas is the root box; padding goes on an inner box, since Satori adds padding to a fixed size.
	return h(
		'div',
		{
			width: CARD_WIDTH,
			height: CARD_HEIGHT,
			position: 'relative',
			fontFamily: 'VT323',
			fontSize: 40,
			color: color.text,
			textShadow: `0 0 8px ${color.glow}`,
			backgroundImage: 'radial-gradient(120% 90% at 30% 0%, #0b2a2a 0%, #04110a 55%, #020806 100%)'
		},
		h(
			'div',
			{ position: 'absolute', left: 64, top: 56, right: 64, bottom: 56, flexDirection: 'column', justifyContent: 'space-between' },
			h('div', { justifyContent: 'space-between', alignItems: 'center' }, h('div', { color: color.dim, textShadow: 'none' }, facts.url), icon('flake', color.cool, 48)),
			h(
				'div',
				{ alignItems: 'center', gap: 40 },
				glowText(facts.day, color.cool, { fontSize: 260, lineHeight: 1 }),
				h(
					'div',
					{ flexDirection: 'column', gap: 16 },
					h('div', { gap: 14 }, ...[0, 1].map((i) => h('div', { opacity: i < facts.stars ? 1 : 0.2 }, icon('star', color.warm, 64)))),
					h('div', { fontSize: 72, lineHeight: 1 }, `Day ${Number(facts.day)}`),
					h('div', { color: color.dim, textShadow: 'none' }, `Advent of Code ${facts.year}`)
				)
			),
			h('div', { justifyContent: 'space-between', alignItems: 'center' }, h('div', { gap: 48 }, ...stats), h('div', { color: color.dim, textShadow: 'none' }, facts.languages))
		),
		// Scanlines over everything, like the pages.
		h('div', { position: 'absolute', left: 0, top: 0, width: CARD_WIDTH, height: CARD_HEIGHT, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.25) 0px, rgba(0,0,0,0.25) 1px, transparent 1px, transparent 3px)' })
	);
}
