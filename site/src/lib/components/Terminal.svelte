<script lang="ts" module>
	/** A shell prompt in the joke file system: `gabber235@aoc:~/2026$`. */
	export { prompt };

	/** Where a path lives in the joke file system: `/2026/1` is `~/2026/day01`. */
	export function directory(path: string): string {
		const [year, day] = path.split('/').filter(Boolean);
		if (day) return `~/${year}/day${day.padStart(2, '0')}`;
		return year ? `~/${year}` : '~';
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * The site's terminal: a panel that slides up over the bottom of the screen the way an editor's
	 * terminal does, with a tab bar and a body for lines. The page transition types into it, and the
	 * `?` key help prints into it. It never blocks the page: a click on it or Escape (handled by the
	 * owner) sends it away. Inside, `.command` types itself (`--chars`, `--type`), `.line` appears in
	 * turn (`--n`, `--line`), `.cursor` blinks, and `prompt` draws a shell prompt.
	 */
	let {
		tab,
		hint = 'click or esc to close',
		label,
		leaving = false,
		ondismiss,
		style = '',
		children
	}: {
		/** The tab's directory, after `zsh ·`. */
		tab: string;
		hint?: string;
		/** A name for screen readers; without one the panel is decoration and hidden from them. */
		label?: string;
		/** Slides it back down. */
		leaving?: boolean;
		ondismiss?: () => void;
		/** Timing variables for the lines inside, such as `--chars: 9`. */
		style?: string;
		children: Snippet;
	} = $props();
</script>

{#snippet prompt(dir: string)}
	<span class="user">gabber235@aoc</span><span class="dim">:</span><span class="dir">{dir}</span><span class="dim">$</span>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: Escape closes it too -->
<section class="terminal" class:leaving aria-hidden={label ? undefined : 'true'} aria-label={label} role={label ? 'region' : undefined} onclick={ondismiss} {style}>
	<header class="bar">
		<span class="tab"><span class="caret">&gt;_</span> zsh <span class="dim">· {tab}</span></span>
		<span class="plus dim">+</span>
		<span class="grow"></span>
		<span class="hint dim">{hint}</span>
		<span class="close">×</span>
	</header>
	<div class="body">
		{@render children()}
	</div>
</section>

<style>
	.terminal {
		--up: 380ms;
		--down: 420ms;
		--type: 420ms;
		--line: 170ms;
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 50;
		cursor: pointer;
		/* A solid panel, lighter than the page so it reads as something laid over it. */
		background: linear-gradient(#0b2c22, #072018);
		border-top: 1px solid var(--cool-mid);
		box-shadow:
			0 -1px 12px rgba(79, 227, 208, 0.35),
			0 -12px 32px rgba(0, 0, 0, 0.35);
		font-size: 1.15rem;
		animation: up var(--up) var(--ease-out) both;
	}
	.leaving {
		animation: down var(--down) cubic-bezier(0.55, 0, 0.75, 0.2) both;
	}
	/* Scanlines, like the rest of the screen. */
	.terminal::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 1px, transparent 1px 3px);
		pointer-events: none;
	}
	/* Both line up with the page's content column; the body's background runs the full width. */
	.bar,
	.body {
		padding-left: max(16px, calc((100vw - 1248px) / 2));
		padding-right: max(16px, calc((100vw - 1248px) / 2));
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 0.85rem;
	}
	.tab {
		padding: 5px 12px;
		background: #072018;
		box-shadow:
			inset 0 1px 0 var(--cool-a),
			inset 1px 0 0 var(--line),
			inset -1px 0 0 var(--line);
	}
	.caret {
		color: var(--cool-a);
	}
	.grow {
		flex: 1;
	}
	.close {
		font-size: 1.1rem;
		line-height: 1;
		color: var(--dim);
		transition: color 0.2s var(--ease-out);
	}
	.terminal:hover .close {
		color: var(--text);
	}
	.body {
		padding-top: 14px;
		padding-bottom: 16px;
		background: #072018;
		border-top: 1px solid var(--line);
	}
	.terminal :global(p) {
		margin: 0;
		line-height: 1.45;
	}
	.terminal :global(.user) {
		color: var(--cool-a);
	}
	.terminal :global(.dir) {
		color: var(--cool-b);
	}
	.terminal :global(.dim) {
		color: var(--dim);
		text-shadow: none;
	}
	/* Typed in, one character per step, once the panel is nearly up. */
	.terminal :global(.command) {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: bottom;
		width: calc(var(--chars) * 1ch);
		color: #e8fff4;
		animation: type var(--type) steps(var(--chars)) calc(var(--up) * 0.7) both;
	}
	/* Printed one after another once the command is typed. */
	.terminal :global(.line) {
		animation: show 0.01s linear calc(var(--up) * 0.7 + var(--type) + 60ms + var(--n) * var(--line)) both;
	}
	/* A block cursor, blinking like a real one. */
	.terminal :global(.cursor) {
		display: inline-block;
		width: 0.6em;
		height: 1em;
		vertical-align: -0.12em;
		background: var(--cool-a);
		box-shadow: 0 0 6px var(--glow);
		animation: blink 1s steps(1) infinite;
	}
	@keyframes up {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes down {
		to {
			transform: translateY(100%);
		}
	}
	@keyframes type {
		from {
			width: 0;
		}
	}
	@keyframes show {
		from {
			visibility: hidden;
		}
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.terminal,
		.terminal :global(.command),
		.terminal :global(.line),
		.terminal :global(.cursor) {
			animation: none;
		}
	}
</style>
