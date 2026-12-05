<script lang="ts">
	import { flareFilter } from '#lib/replay/index.js';
	import { SEALED } from './heat';

	/**
	 * One thing in the shed, centred on (`x`, `y`) in its actor's box: a paper `slip` (a String), a
	 * stencilled `crate` (an Int), a floor `tag`, an entry `card`, or a flat car's `plate`. `lit` (0 to
	 * about 1.6) warms its edge and glow like a lamp turned on it; `dust` (0 to 1) is a stencilled number
	 * puffing off as the new one is pressed on: it rises, spreads and fades, never pops.
	 *
	 * `tone` is the colour of the code it carries (see `tone.ts`): its digits and a tint of its edge
	 * take it, and a lamp on it lights only the edge and the glow, so the code's colour still shows
	 * while it is read. `light` is the lamp's colour: warm for what the code reads, violet for part 2's
	 * picks. The lamp reads as light shining on the box: a bright ring round its edge, a halo outside
	 * and the same light spilling a little way in from the edge, while the digits keep the code's
	 * colour. A box without a tone holds a plain number (a count, a start value, -1): its digits are
	 * `dim`, so no plain number reads as a code, and they warm with the lamp.
	 *
	 * On the developer's input nothing is written on a box: `hidden` seals it (a code, a product: one
	 * `ice` body, see `heat.ts`), and `fill` colours its body by its count on the cool to hot scale. A
	 * card (`key=count`) with `keyed` keeps a sealed strip on its left for its key. A body's colour
	 * fades to a new one like a glow.
	 */
	let {
		x,
		y,
		w,
		h = w,
		kind,
		text = '',
		hidden = false,
		lit = 0,
		dim = false,
		opacity = 1,
		rotate = 0,
		old = null,
		dust = 1,
		inked = 1,
		tone = null,
		light = 'var(--warm-a)',
		fill = null,
		keyed = false,
		font = Math.min(w / Math.max(2, text.length) * 1.5, h * 0.8)
	}: {
		x: number;
		y: number;
		w: number;
		h?: number;
		kind: 'slip' | 'crate' | 'tag' | 'card' | 'plate';
		text?: string;
		hidden?: boolean;
		lit?: number;
		dim?: boolean;
		opacity?: number;
		rotate?: number;
		/** The number being stencilled over, while `dust` runs. */
		old?: string | null;
		dust?: number;
		/** How much of its text shows (0 to 1): a slip torn off small writes its code in as it grows. */
		inked?: number;
		/** The code's colour, or null for a box with no code (a count, a hidden code). */
		tone?: string | null;
		/** The colour of the lamp `lit` turns on it. */
		light?: string;
		/** On the developer's input: its body's colour (a count's bucket); nothing is written on it. */
		fill?: string | null;
		/** With `fill`, a sealed strip on the left for a card's key. */
		keyed?: boolean;
		font?: number;
	} = $props();

	/**
	 * The text keeps inside its box: no taller than the box less its edges, no wider than its glyphs
	 * allow (VT323 draws about half an em per glyph, the mono slips about 0.62).
	 */
	const edge = $derived(kind === 'crate' ? 2 : 1);
	const fit = $derived(Math.min(font, (h - 2 * edge) / 1.3, (w - 2 * edge - 2) / (Math.max(1, text.length) * (kind === 'slip' ? 0.62 : 0.52))));
	const size = $derived(Math.max(10, fit));
	/** Room for the glyphs' line box, but never taller than the box (a phone's smallest slips hit the 10 px floor). */
	const leading = $derived(`${Math.min(size * 1.3, h - 2 * edge)}px`);
	const press = $derived(old !== null && dust < 1);
	/** The new number is pressed on in the second half of the stencil: it lands a little large and settles. */
	const ink = $derived(press ? Math.max(0, (dust - 0.45) / 0.55) : 1);
	/** The colour its body takes on the developer's input, where nothing is written: a count's, or sealed. */
	const body = $derived(fill ?? (hidden ? SEALED : null));
</script>

<div
	class="box {kind}"
	class:dim
	class:toned={!!tone && !body}
	class:sealed={!!body}
	style:--tone={tone}
	style:--fill={body}
	style:--light={light}
	style:left="{x}px"
	style:top="{y}px"
	style:width="{w}px"
	style:height="{h}px"
	style:opacity
	style:transform="translate(-50%, -50%) rotate({rotate}deg)"
	style:--lit={Math.min(1, lit)}
	style:filter={flareFilter(lit)}
	style:font-size="{size}px"
	style:--leading={leading}
>
	{#if body}
		<span class="chip" style:inset="{edge + 1}px"></span>
		{#if keyed}<span class="chip key" style:inset="{edge + 1}px"></span>{/if}
	{:else}
		<span class="ink" style:opacity={ink * inked} style:transform={press ? `scale(${1.25 - 0.25 * ink})` : null}>{text}</span>
	{/if}
	{#if press && !body}
		<span class="dust" style:opacity={1 - Math.min(1, dust / 0.5)} style:transform="translate(-50%, calc(-50% - {dust * 0.9}em)) scale({1 + dust * 0.8})" style:filter="blur({dust * 3}px)">{old}</span>
	{/if}
</div>

<style>
	.box {
		position: absolute;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		line-height: 1;
		white-space: nowrap;
		font-family: var(--pixel);
		--edge: var(--line);
		--light: var(--warm-a);
		border: 1px solid color-mix(in srgb, var(--light) calc(var(--lit) * 100%), var(--edge));
		/* The lamp: a ring of its light just outside the edge, a wide halo, and light spilling in from the edge. */
		box-shadow:
			0 0 0 calc(var(--lit) * 2px) color-mix(in srgb, var(--light) calc(var(--lit) * 85%), transparent),
			0 0 calc(var(--lit) * 22px) calc(var(--lit) * 3px) color-mix(in srgb, var(--light) calc(var(--lit) * 70%), transparent),
			inset 0 0 calc(var(--lit) * 12px) color-mix(in srgb, var(--light) calc(var(--lit) * 55%), transparent);
		color: color-mix(in srgb, var(--light) calc(var(--lit) * 100%), var(--dim));
		transition: opacity 300ms var(--ease-out);
	}
	.box.dim {
		opacity: 0.38;
	}
	/* A String: a torn slip of paper, its text in quotes. */
	.slip {
		--edge: var(--dim);
		border-style: dashed;
		font-family: var(--mono);
		background: color-mix(in srgb, var(--text) 7%, var(--bg));
	}
	/* An Int: a crate with its code stencilled on, slats behind. */
	.crate {
		--edge: var(--cool-mid);
		border-width: 2px;
		background:
			repeating-linear-gradient(0deg, transparent 0 5px, color-mix(in srgb, var(--cool-mid) 14%, transparent) 5px 6px),
			color-mix(in srgb, var(--cool-mid) 8%, var(--bg));
	}
	.tag {
		--edge: var(--cool-a);
		background: var(--bg);
	}
	.card {
		--edge: var(--cool-b);
		background: color-mix(in srgb, var(--cool-b) 7%, var(--bg));
	}
	.plate {
		--edge: var(--dim);
		background: color-mix(in srgb, var(--text) 5%, var(--bg));
	}
	/* A box carrying a code: the code's colour on its digits and, tinted, on its edge; the lamp only lights the edge. */
	.box.toned {
		--edge: color-mix(in srgb, var(--tone) 55%, var(--line));
		color: var(--tone);
	}
	.crate.toned {
		--edge: color-mix(in srgb, var(--tone) 70%, var(--line));
		background:
			repeating-linear-gradient(0deg, transparent 0 5px, color-mix(in srgb, var(--tone) 14%, transparent) 5px 6px),
			color-mix(in srgb, var(--tone) 8%, var(--bg));
	}
	/* On the developer's input: a body of one colour, nothing written on it. */
	.box.sealed {
		--edge: color-mix(in srgb, var(--fill) 70%, var(--line));
	}
	.chip {
		position: absolute;
		background: color-mix(in srgb, var(--fill) 58%, var(--bg));
		transition: background-color 300ms var(--ease-out);
	}
	/* A card's key, sealed, on its left. */
	.chip.key {
		right: auto !important;
		width: 34%;
		background: color-mix(in srgb, var(--cool-b) 58%, var(--bg));
		border-right: 1px solid var(--bg);
	}
	/* The glyphs' own line box is as tall as the font draws them (`fit` keeps it inside the box), so nothing reads as trimmed. */
	.ink {
		display: inline-block;
		line-height: var(--leading);
	}
	.dust {
		position: absolute;
		left: 50%;
		top: 50%;
		color: var(--dim);
		pointer-events: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.box,
		.chip {
			transition: none;
		}
	}
</style>
