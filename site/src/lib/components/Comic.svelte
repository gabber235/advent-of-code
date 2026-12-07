<script lang="ts">
	import { onMount } from 'svelte';
	import type { DaySummary } from '#lib/server/results.js';
	import { layoutComic, shapePanels, type PanelShape, type PanelSize } from '#lib/comic.js';
	import { doorState, unlocksAt } from '#lib/doors.js';
	import { extras } from '#lib/extras.js';
	import Emblem from './Emblem.svelte';
	import Icon from './Icon.svelte';
	import PanelScene from './PanelScene.svelte';
	import PanelUnwrap from './PanelUnwrap.svelte';

	/**
	 * A year as one comic page: a panel per day in reading order, laid out by `layoutComic` in blocks of
	 * unequal panels whose gutters lean (`shapePanels`), so panels are four sided shapes, not boxes. A
	 * solved day's panel is open: its scene in big type when it has one, else its emblem large, and a
	 * caption. Any other day is a closed panel with its number.
	 *
	 * One DOM: each panel carries its place and shape for every screen width (1, 2 and 3 panels side by
	 * side), and a container query picks the one that applies, so the page prerenders and re-flows
	 * without script. Each panel grows into the gutters by the slant and clips back to its shape; the
	 * shape is both what shows and what takes the pointer.
	 *
	 * On load the open panels unwrap one after another, overlapping: each with its day's own unwrap (the
	 * one its code panel uses) or the default gift wrap, at double speed.
	 */
	let { year, days }: { year: number; days: DaySummary[] } = $props();

	// The build fixes a first guess; the browser corrects it, and a locked day opens on its day.
	let now = $state(new Date());
	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(timer);
	});

	const sizes = $derived(days.map((d): PanelSize => extras(year, d.day).panel?.size ?? 'small'));
	/** Per capacity (1, 2, 3 side by side), each day's place on the grid and its shape. */
	const pages = $derived(
		[1, 2, 3].map((capacity) => {
			const layout = layoutComic(sizes, capacity);
			return { panels: layout.panels, shapes: shapePanels(layout) };
		})
	);

	/**
	 * A shape as a CSS polygon on the panel's grown box, `inset` in from its edges. The box is grown by
	 * the slant on every side, so a shift of 0 is the grid cell's edge and a shift of 1 a full slant.
	 */
	function polygon(s: PanelShape, inset: string) {
		const S = 'var(--slant)';
		const left = (k: number) => `calc(${S} * ${1 + k} + ${inset})`;
		const right = (k: number) => `calc(100% - ${S} * ${1 - k} - ${inset})`;
		return `polygon(${left(s.left.top)} ${left(s.top.left)}, ${right(s.right.top)} ${left(s.top.right)}, ${right(s.right.bottom)} ${right(s.bottom.right)}, ${left(s.left.bottom)} ${right(s.bottom.left)})`;
	}

	function countdown(day: number) {
		const ms = unlocksAt(year, day).getTime() - now.getTime();
		const hours = Math.floor(ms / 3_600_000);
		if (hours >= 48) return `in ${Math.floor(hours / 24)} days`;
		if (hours >= 1) return `in ${hours}h`;
		return `in ${Math.max(1, Math.ceil(ms / 60_000))}m`;
	}
	/** An open day's scene height in cells, which a phone panel makes room for; null without a scene. */
	const sceneRows = (day: number, state: string) => (state === 'open' && extras(year, day).scene?.core.rows) || null;
	/** The height in px each day's scene asks for at its panel's width on a phone or tablet, once measured. */
	let needs: Record<number, number | undefined> = $state({});
	const padded = (day: number) => String(day).padStart(2, '0');
	const next = $derived(days.find((d) => doorState(year, d.day, d.languages.length > 0, now) === 'locked')?.day ?? null);

	/** The open panel under the pointer or focus: its emblem plays its loop, its scene its hover move. */
	let hovered: number | null = $state(null);
	/** A closed panel that was just knocked on: it shakes for a moment. */
	let knocked: number | null = $state(null);
	let knocks = 0;
	function knock(day: number) {
		knocked = day;
		const mine = ++knocks;
		setTimeout(() => mine === knocks && (knocked = null), 600);
	}

	/**
	 * The opening: an open panel unwraps once it is in view, its bottom above the fold with a margin
	 * of `FOLD_MARGIN` of the viewport, so the reader sees each door open as they scroll. Panels that
	 * come into view together open in reading order, each starting `STAGGER` ms after the last.
	 */
	const STAGGER = 280;
	const FOLD_MARGIN = '10%';
	let opening = $state(new Set<number>());
	let unwrapped = $state(new Set<number>());
	const solved = $derived(new Set(days.filter((d) => d.languages.length).map((d) => d.day)));
	const queue: number[] = [];
	let ready = false;
	let pump: ReturnType<typeof setTimeout> | null = null;

	function openNext() {
		pump = null;
		const day = queue.shift();
		if (day === undefined) return;
		opening = new Set([...opening, day]);
		pump = setTimeout(openNext, STAGGER);
	}

	function enqueue(day: number) {
		if (!solved.has(day) || opening.has(day) || queue.includes(day)) return;
		queue.push(day);
		queue.sort((a, b) => a - b);
		if (ready && !pump) openNext();
	}

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			unwrapped = new Set(solved);
			return;
		}
		const start = setTimeout(() => {
			ready = true;
			openNext();
		}, 400);
		return () => {
			clearTimeout(start);
			if (pump) clearTimeout(pump);
		};
	});

	/** Queues a panel's door once its bottom has passed the fold, or it fills the view when it is taller. */
	function door(node: HTMLElement, day: number) {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					const fold = entry.rootBounds ?? { bottom: innerHeight * 0.9, height: innerHeight * 0.9 };
					const above = entry.boundingClientRect.bottom <= fold.bottom + 1;
					const fills = entry.isIntersecting && entry.intersectionRect.height >= fold.height * 0.95;
					if (above || fills) {
						enqueue(day);
						observer.disconnect();
					}
				}
			},
			{ rootMargin: `0px 0px -${FOLD_MARGIN} 0px`, threshold: Array.from({ length: 21 }, (_, k) => k / 20) }
		);
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	/**
	 * Arrow keys move the focus between panels: left and right in reading order, up and down to the
	 * panel straight above or below (or the nearest one in that direction), by where they sit on screen.
	 */
	function arrows(event: KeyboardEvent) {
		if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
		const panels = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.content > a, .content > button')];
		const at = panels.indexOf(document.activeElement as HTMLElement);
		if (at < 0) return;
		let to: HTMLElement | undefined;
		if (event.key === 'ArrowLeft') to = panels[at - 1];
		else if (event.key === 'ArrowRight') to = panels[at + 1];
		else {
			const from = panels[at].getBoundingClientRect();
			const down = event.key === 'ArrowDown';
			const centre = from.left + from.width / 2;
			const beyond = panels
				.map((el) => ({ el, box: el.getBoundingClientRect() }))
				.filter(({ box }) => (down ? box.top >= from.top + from.height / 2 : box.bottom <= from.bottom - from.height / 2))
				.filter(({ box }) => (down ? box.top > from.top + 4 : box.top < from.top - 4))
				.sort((a, b) => (down ? a.box.top - b.box.top : b.box.top - a.box.top));
			to = (beyond.find(({ box }) => box.left <= centre && box.right >= centre) ?? beyond[0])?.el;
		}
		if (!to) return;
		event.preventDefault();
		to.focus();
	}
</script>

<svelte:head>
	<!-- Without script nothing would unwrap, so the panels show unwrapped. -->
	<noscript><style>.wrapping { display: none !important; }</style></noscript>
</svelte:head>

<div class="page">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions: arrow keys move between the panels inside -->
	<ol class="grid" onkeydown={arrows}>
		{#each days as day, i (day.day)}
			{@const state = doorState(year, day.day, day.languages.length > 0, now)}
			{@const [one, two, three] = pages.map((p) => ({ place: p.panels[i], shape: p.shapes[i] }))}
			<li
				use:door={day.day}
				class="panel {state}"
				class:scened={!!sceneRows(day.day, state)}
				style:--scene-rows={sceneRows(day.day, state)}
				style:--scene-need={needs[day.day] ? `${needs[day.day]}px` : undefined}
				class:next={day.day === next}
				class:knocked={knocked === day.day}
				style:--c1="{one.place.col + 1} / span {one.place.cols}"
				style:--r1="{one.place.row + 1} / span {one.place.rows}"
				style:--c2="{two.place.col + 1} / span {two.place.cols}"
				style:--r2="{two.place.row + 1} / span {two.place.rows}"
				style:--c3="{three.place.col + 1} / span {three.place.cols}"
				style:--r3="{three.place.row + 1} / span {three.place.rows}"
				style:--outer-1={polygon(one.shape, '0px')}
				style:--inner-1={polygon(one.shape, 'var(--ink)')}
				style:--outer-2={polygon(two.shape, '0px')}
				style:--inner-2={polygon(two.shape, 'var(--ink)')}
				style:--outer-3={polygon(three.shape, '0px')}
				style:--inner-3={polygon(three.shape, 'var(--ink)')}
			>
				<div class="frame">
					<div class="content">
						{#if state === 'open'}
							{@const { emblem, panel, scene, unwrap } = extras(year, day.day)}
							<a
								href="/{year}/{day.day}"
								class="open-panel"
								aria-label="Day {day.day}{panel?.title ? `, ${panel.title}` : ''}, {day.stars} of 2 stars"
								onpointerenter={() => (hovered = day.day)}
								onpointerleave={() => hovered === day.day && (hovered = null)}
								onfocus={() => (hovered = day.day)}
								onblur={() => hovered === day.day && (hovered = null)}
							>
								<span class="sky" aria-hidden="true"></span>
								{#if scene}
									<span class="scene-box"><PanelScene {scene} hovered={hovered === day.day} bind:need={needs[day.day]} /></span>
								{:else}
									<span class="emblem" aria-hidden="true">
										{#if emblem}<Emblem {emblem} size={96} playing={hovered === day.day} />{:else}<Icon name="tree" size={64} />{/if}
									</span>
								{/if}
								<span class="caption top" class:sealed={scene && emblem}>
									{#if scene && emblem}<span class="seal" aria-hidden="true"><Emblem {emblem} size={48} playing={hovered === day.day} /></span>{/if}
									day {padded(day.day)}
								</span>
								<span class="caption bottom">
									{#if panel?.title}<span class="title">{panel.title}</span>{/if}
									<span class="stars">
										{#each { length: 2 } as _, s (s)}
											<span class:unlit={s >= day.stars}><Icon name="star" size={14} tone="warm" /></span>
										{/each}
									</span>
								</span>
							</a>
							{#if !unwrapped.has(day.day)}
								<PanelUnwrap {unwrap} opening={opening.has(day.day)} ondone={() => (unwrapped = new Set([...unwrapped, day.day]))} />
							{/if}
						{:else}
							<button
								class="closed-panel"
								onclick={() => knock(day.day)}
								aria-label={state === 'missed' ? `Day ${day.day}, not solved` : `Day ${day.day}, opens ${countdown(day.day)}`}
							>
								<span class="number">{padded(day.day)}</span>
								{#if state === 'locked' && day.day === next}<span class="when">opens {countdown(day.day)}</span>{/if}
								{#if state === 'missed'}<span class="when dim">not solved</span>{/if}
							</button>
						{/if}
					</div>
				</div>
			</li>
		{/each}
	</ol>
</div>

<style>
	/* The page measures itself, so the panels follow the room they get, not the window. */
	.page {
		container: comic / inline-size;
		/* The panels grow past the page's edge by the slant and clip back inside it; that overflow must
		   not scroll the page, but the drop shadow may show. */
		overflow: clip;
		overflow-clip-margin: 10px;
	}
	/*
	 * --slant is how far a gutter may lean at each end; --ink the border's width. On the narrowest
	 * screens the panels are plain boxes; a phone leans a little, a wide screen more.
	 */
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		grid-auto-rows: minmax(clamp(170px, 55cqw, 260px), auto);
		gap: 16px;
		--slant: 0px;
		--ink: 2px;
	}
	.panel {
		grid-column: var(--c1);
		grid-row: var(--r1);
		--outer: var(--outer-1);
		--inner: var(--inner-1);
	}
	@container comic (min-width: 300px) {
		.grid {
			grid-auto-rows: minmax(clamp(165px, 46cqw, 250px), auto);
			--slant: 9px;
		}
		.panel {
			grid-column: var(--c2);
			grid-row: var(--r2);
			--outer: var(--outer-2);
			--inner: var(--inner-2);
		}
	}
	@container comic (min-width: 820px) {
		.grid {
			grid-auto-rows: clamp(190px, 16cqw, 270px);
			gap: 22px;
			--slant: 22px;
		}
		.panel {
			grid-column: var(--c3);
			grid-row: var(--r3);
			--outer: var(--outer-3);
			--inner: var(--inner-3);
		}
	}

	/*
	 * On a phone or tablet a panel with a scene is at least tall enough for the scene, whatever its size
	 * hint: the scene box's insets (two slants and the top caption above, two slants and a two line
	 * bottom caption below) plus the height the scene asks for at the panel's width (`narrowHeight`:
	 * the core that lands biggest there, up to 22px, never under 16px), or its core's rows at 16px
	 * until the page has measured. Its grid row grows to fit, and the row's other panels stretch with
	 * it, so the page keeps no holes. On a wide screen the size hint alone sets the height.
	 */
	.panel.scened {
		min-height: calc(var(--scene-need, var(--scene-rows) * 16px) + var(--slant) * 4 + 86px);
	}
	@container comic (min-width: 820px) {
		.panel.scened {
			min-height: 0;
		}
	}

	/*
	 * A comic panel: it grows into the gutters by the slant and clips back to its shape. The frame is
	 * the ink (the border colour, clipped to the outer shape); the content sits inside it, clipped to
	 * the shape the ink's width in. Only the content takes the pointer, so a click or hover follows the
	 * shape that shows, never the box around it. The hard drop shadow follows the shape too.
	 */
	.panel {
		position: relative;
		min-width: 0;
		margin: calc(-1 * var(--slant));
		pointer-events: none;
		filter: drop-shadow(5px 5px 0 #010805);
		transition:
			translate 0.3s var(--ease-out),
			filter 0.3s var(--ease-out);
	}
	.frame {
		position: absolute;
		inset: 0;
		clip-path: var(--outer);
		background: #2c7a62;
		transition: background-color 0.3s var(--ease-out);
	}
	.content {
		position: absolute;
		inset: 0;
		clip-path: var(--inner);
		pointer-events: auto;
		background-color: #06170f;
		background-image: radial-gradient(rgba(125, 255, 168, 0.08) 1px, transparent 1.6px);
		background-size: 7px 7px;
	}
	/* Both are reset with a low weight, so the rules for each kind of panel below still apply. */
	:where(.content > a, .content > button) {
		all: unset;
		box-sizing: border-box;
		position: absolute;
		inset: 0;
		cursor: pointer;
	}
	.content > a:focus-visible,
	.content > button:focus-visible {
		outline: 2px dashed var(--cool-b);
		outline-offset: calc(-1 * (var(--slant) * 2 + 6px));
	}

	/* Open panels. */
	.open .frame {
		background: #3fae86;
	}
	.open:has(.content:hover),
	.open:focus-within {
		translate: -2px -2px;
		filter: drop-shadow(7px 7px 0 #010805);
	}
	.open:has(.content:hover) .frame,
	.open:focus-within .frame {
		background: var(--cool-a);
	}
	.open-panel {
		display: flex;
		align-items: center;
		justify-content: center;
		container-type: size;
	}
	/* Idle: a slow aurora glow breathing behind the picture, and a few twinkling specks. */
	.sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(1.5px 1.5px at 18% 30%, var(--cool-b), transparent),
			radial-gradient(1.5px 1.5px at 78% 22%, var(--warm-a), transparent),
			radial-gradient(1.5px 1.5px at 64% 74%, var(--cool-a), transparent),
			radial-gradient(1.5px 1.5px at 30% 80%, var(--cool-mid), transparent),
			radial-gradient(ellipse at 50% 45%, rgba(125, 255, 168, 0.16), transparent 65%);
		animation: twinkle 4.5s ease-in-out infinite;
		transition: filter 0.3s var(--ease-out);
	}
	@keyframes twinkle {
		50% {
			opacity: 0.55;
		}
	}
	.open-panel:hover .sky,
	.open-panel:focus-visible .sky {
		filter: brightness(1.6);
	}
	.emblem {
		position: relative;
		display: block;
		width: min(55cqw, 58cqh, 160px);
		aspect-ratio: 1;
		animation: drift 5s ease-in-out infinite;
		transition: transform 0.35s var(--ease-out);
		filter: drop-shadow(0 0 10px rgba(125, 255, 168, 0.25));
	}
	.emblem :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	@keyframes drift {
		50% {
			translate: 0 -4px;
		}
	}
	.open-panel:hover .emblem,
	.open-panel:focus-visible .emblem {
		transform: scale(1.08);
	}
	/* A scene fills the panel between the captions, in big type, clear of the leaning edges. */
	.scene-box {
		position: absolute;
		inset: calc(var(--slant) * 2 + 30px) calc(var(--slant) * 2 + 4px) calc(var(--slant) * 2 + 32px);
	}
	/* On a narrow panel (a half width one on a phone) the title wraps under the stars, so the bottom
	   caption takes two lines and the scene ends above both. */
	@container (max-width: 260px) {
		.scene-box {
			bottom: calc(var(--slant) * 2 + 56px);
		}
	}
	/* Caption boxes, the comic way: a pale box with dark lettering, set into a corner. */
	.caption {
		position: absolute;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 1px 8px;
		max-width: calc(100% - var(--slant) * 4 - 20px);
		background: #e8ffd8;
		color: #04110a;
		text-shadow: none;
		font-size: 1.05rem;
		line-height: 1.25;
		box-shadow: 2px 2px 0 #010805;
		white-space: nowrap;
	}
	.caption.top {
		top: calc(var(--slant) * 2 + 6px);
		left: calc(var(--slant) * 2 + 6px);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	/* The seal: the day's emblem drawn big, stamped over the caption's corner and hanging out past it,
	   with a hard ink outline so it reads on the pale caption and on the dark scene alike. */
	.caption.sealed {
		padding-left: 46px;
	}
	.seal {
		position: absolute;
		left: -10px;
		top: 50%;
		width: 48px;
		height: 48px;
		translate: 0 -50%;
		rotate: -8deg;
		filter: drop-shadow(1.5px 0 0 #04110a) drop-shadow(-1.5px 0 0 #04110a) drop-shadow(0 1.5px 0 #04110a) drop-shadow(0 -1.5px 0 #04110a)
			drop-shadow(2px 2px 0 #010805);
		transition: rotate 0.35s var(--ease-out), scale 0.35s var(--ease-out);
	}
	.seal :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.open-panel:hover .seal,
	.open-panel:focus-visible .seal {
		rotate: 4deg;
		scale: 1.12;
	}
	@container comic (max-width: 819px) {
		.caption.sealed {
			padding-left: 38px;
		}
		.seal {
			width: 40px;
			height: 40px;
			left: -8px;
		}
	}
	.caption.bottom {
		bottom: calc(var(--slant) * 2 + 6px);
		right: calc(var(--slant) * 2 + 6px);
		background: #0b2a1f;
		color: var(--warm-a);
		border: 1px solid #3fae86;
	}
	/* A long title on a narrow panel wraps rather than being cut. */
	.caption.bottom {
		white-space: normal;
	}
	.title {
		overflow-wrap: anywhere;
	}
	.stars {
		display: flex;
		flex: none;
		gap: 3px;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}

	/* Closed panels: the calendar's shut window, just its number, sealed with a ribbon. */
	.closed-panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		background:
			linear-gradient(90deg, transparent calc(50% - 5px), rgba(255, 122, 122, 0.16) calc(50% - 5px) calc(50% + 5px), transparent calc(50% + 5px)),
			linear-gradient(150deg, rgba(20, 80, 60, 0.55), rgba(4, 18, 12, 0.7));
	}
	.number {
		font-size: clamp(2.4rem, 5vw, 4.2rem);
		line-height: 1;
		color: var(--dim);
		padding: 0 10px;
		background-color: #06170f;
		transition: color 0.3s var(--ease-out);
	}
	.when {
		font-size: 1rem;
		padding: 0 8px;
		background-color: #06170f;
	}
	.panel:not(.open):has(.content:hover) {
		rotate: -0.6deg;
	}
	.panel:not(.open):has(.content:hover) .number {
		color: var(--text);
	}
	.knocked .closed-panel {
		animation: shake 0.5s var(--ease-out);
	}
	@keyframes shake {
		20% {
			transform: translateX(-4px);
		}
		40% {
			transform: translateX(3px);
		}
		60% {
			transform: translateX(-2px);
		}
		80% {
			transform: translateX(1px);
		}
	}
	.missed .number {
		color: #b8607c;
	}
	/* The next day to open: warm light leaks round its edges, gently breathing. */
	.next .frame {
		background: #a08a3c;
	}
	.next .closed-panel {
		animation: leak 3.2s ease-in-out 1s infinite;
	}
	.next .number,
	.next .when {
		color: var(--warm-a);
	}
	@keyframes leak {
		50% {
			box-shadow: inset 0 0 26px rgba(255, 210, 120, 0.28);
		}
	}

	/* Reduced motion: no unwrapping, no idle, no hover moves; the page stands at rest. */
	@media (prefers-reduced-motion: reduce) {
		.content :global(.wrapping) {
			display: none;
		}
		.emblem,
		.sky,
		.knocked .closed-panel,
		.next .closed-panel {
			animation: none;
		}
		.panel,
		.frame,
		.sky,
		.emblem,
		.number {
			transition: none;
		}
		.open:has(.content:hover),
		.open:focus-within,
		.panel:not(.open):has(.content:hover),
		.open-panel:hover .emblem,
		.open-panel:focus-visible .emblem {
			translate: none;
			rotate: none;
			transform: none;
		}
	}
</style>
