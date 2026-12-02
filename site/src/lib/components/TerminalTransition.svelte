<script lang="ts">
	import { onNavigate } from '$app/navigation';

	/**
	 * The page transition, as a joke. The page slides down to uncover a terminal above it, the
	 * terminal types the command for where you are going and answers, the new page swaps in out of
	 * sight, and it slides back up over the terminal. Off under reduced motion.
	 */
	let shown: { command: string; answer: string } | null = $state(null);
	/** Bumped per navigation so the typing restarts and stale timers stand down. */
	let turn = $state(0);

	const SHIFT_PX = 132;
	const DOWN_MS = 420;
	const TYPE_MS = 560;
	const HOLD_MS = 260;
	const UP_MS = 520;

	function describe(path: string): { command: string; answer: string } {
		const [year, day] = path.split('/').filter(Boolean);
		if (day) return { command: `cd ${year}/day${day.padStart(2, '0')}`, answer: `opening door ${day.padStart(2, '0')} ... ` };
		if (year) return { command: `cal ${year}`, answer: `${year} ... ` };
		return { command: 'cd ~', answer: 'home ... ' };
	}

	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
	const root = () => document.documentElement;

	onNavigate((navigation) => {
		const to = navigation.to?.url;
		if (!to || to.pathname === navigation.from?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const mine = ++turn;
		shown = describe(to.pathname);
		root().style.setProperty('--shift', `${SHIFT_PX}px`);
		root().style.setProperty('--down', `${DOWN_MS}ms`);
		root().style.setProperty('--up', `${UP_MS}ms`);
		root().classList.remove('unshift');
		root().classList.add('shift');
		return new Promise<void>((resolve) => {
			wait(DOWN_MS + TYPE_MS + HOLD_MS).then(() => {
				resolve();
				navigation.complete.then(async () => {
					await wait(80);
					if (mine !== turn) return;
					root().classList.replace('shift', 'unshift');
					await wait(UP_MS);
					if (mine !== turn) return;
					root().classList.remove('unshift');
					shown = null;
				});
			});
		});
	});
</script>

{#if shown}
	{#key turn}
		<div
			class="terminal"
			aria-hidden="true"
			style:--type="{TYPE_MS}ms"
			style:--chars={shown.command.length}
			style:height="{SHIFT_PX}px"
		>
			<p><span class="prompt">gabber235@aoc:~$</span> <span class="command">{shown.command}</span><span class="cursor">_</span></p>
			<p class="answer">{shown.answer}<span class="ok">ok</span></p>
		</div>
	{/key}
{/if}

<style>
	.terminal {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 50;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 0 max(16px, calc((100vw - 1248px) / 2));
		background: linear-gradient(#020806 70%, rgba(2, 8, 6, 0.85));
		border-bottom: 1px solid var(--line);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
		font-size: 1.4rem;
		clip-path: inset(0 0 100% 0);
		animation: reveal var(--down) var(--ease-out) both;
	}
	/* Behind the scanlines, like the rest of the screen. */
	.terminal::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.25) 0 1px, transparent 1px 3px);
		pointer-events: none;
	}
	:global(html.unshift) .terminal {
		animation: hide var(--up) cubic-bezier(0.55, 0, 0.2, 1) both;
	}
	p {
		margin: 0 0 4px;
	}
	.prompt {
		color: var(--dim);
		text-shadow: none;
	}
	.command {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: bottom;
		width: calc(var(--chars) * 1ch);
		animation: type calc(var(--type) * 0.75) steps(var(--chars)) calc(var(--down) * 0.6) both;
	}
	.cursor {
		animation: blink 0.5s steps(1) infinite;
	}
	.answer {
		color: var(--dim);
		text-shadow: none;
		animation: show 0.01s linear calc(var(--down) * 0.6 + var(--type) * 0.85) both;
	}
	.ok {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	/* The page itself moves: down to uncover the terminal, then back up over it. */
	:global(html.shift) :global(.page),
	:global(html.unshift) :global(.page) {
		transition: transform var(--up) cubic-bezier(0.55, 0, 0.2, 1);
	}
	:global(html.shift) :global(.page) {
		transform: translateY(var(--shift));
		transition: transform var(--down) var(--ease-out);
	}
	:global(html.shift),
	:global(html.unshift) {
		overflow: hidden;
	}
	@keyframes reveal {
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	@keyframes hide {
		from {
			clip-path: inset(0 0 0 0);
		}
		to {
			clip-path: inset(0 0 100% 0);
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
</style>
