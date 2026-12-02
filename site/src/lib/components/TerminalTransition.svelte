<script lang="ts">
	import { onNavigate } from '$app/navigation';

	/**
	 * The page transition, as a joke: a terminal panel slides up over the bottom of the screen, the
	 * way an editor's terminal does, types the command for where you are going, prints a little
	 * festive nonsense, and slides away as the new page arrives behind it. Off under reduced motion.
	 */
	let shown: { command: string; lines: string[] } | null = $state(null);
	let leaving = $state(false);
	/** Bumped per navigation so the typing restarts and stale timers stand down. */
	let turn = $state(0);

	const UP_MS = 380;
	const TYPE_MS = 420;
	const LINE_MS = 170;
	const HOLD_MS = 1100;
	const DOWN_MS = 420;

	const NONSENSE = [
		'untangling the fairy lights',
		'checking the naughty list twice',
		'feeding the reindeer',
		'warming the JIT with hot cocoa',
		'bribing the elves with cookies',
		'polishing the baubles',
		'defrosting the CPU',
		'counting stars, carefully',
		'wrapping the stack frames',
		'shovelling snow off the heap',
		'tuning the sleigh bells',
		'asking Santa for more cores'
	];

	function pick(count: number): string[] {
		const pool = [...NONSENSE];
		return Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
	}

	function describe(path: string): { command: string; lines: string[] } {
		const [year, day] = path.split('/').filter(Boolean);
		if (day) return { command: `cd ${year}/day${day.padStart(2, '0')}`, lines: [...pick(2), `opening door ${day.padStart(2, '0')}`] };
		if (year) return { command: `cal ${year}`, lines: [...pick(2), `hanging up the ${year} calendar`] };
		return { command: 'cd ~', lines: [...pick(1), 'going home'] };
	}

	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	onNavigate((navigation) => {
		const to = navigation.to?.url;
		if (!to || to.pathname === navigation.from?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const mine = ++turn;
		shown = describe(to.pathname);
		leaving = false;
		const busy = UP_MS + TYPE_MS + shown.lines.length * LINE_MS + 200;
		return new Promise<void>((resolve) => {
			wait(busy).then(() => {
				resolve();
				navigation.complete.then(async () => {
					// Stay up a moment over the new page, so the lines can be read.
					await wait(HOLD_MS);
					if (mine !== turn) return;
					leaving = true;
					await wait(DOWN_MS);
					if (mine === turn) shown = null;
				});
			});
		});
	});
</script>

{#if shown}
	{#key turn}
		<section
			class="terminal"
			class:leaving
			aria-hidden="true"
			style:--up="{UP_MS}ms"
			style:--type="{TYPE_MS}ms"
			style:--line="{LINE_MS}ms"
			style:--down="{DOWN_MS}ms"
			style:--chars={shown.command.length}
		>
			<header class="tabs">
				<span class="tab on">terminal</span>
				<span class="tab">output</span>
				<span class="tab">problems <span class="badge">0</span></span>
			</header>
			<div class="body">
				<p><span class="prompt">gabber235@aoc:~$</span> <span class="command">{shown.command}</span></p>
				{#each shown.lines as line, i (i)}
					<p class="line" style:--n={i}>
						<span class="said">{line} ...</span>
						<span class="ok">ok</span>
					</p>
				{/each}
				<p class="line" style:--n={shown.lines.length}><span class="prompt">gabber235@aoc:~$</span> <span class="cursor">_</span></p>
			</div>
		</section>
	{/key}
{/if}

<style>
	.terminal {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 50;
		height: min(240px, 40dvh);
		display: flex;
		flex-direction: column;
		/* Glass over the page rather than a wall: the page shows through, blurred. */
		background: rgba(4, 22, 16, 0.7);
		backdrop-filter: blur(6px) saturate(1.2);
		-webkit-backdrop-filter: blur(6px) saturate(1.2);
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
	.tabs {
		display: flex;
		gap: 2px;
		padding: 0 max(16px, calc((100vw - 1248px) / 2));
		border-bottom: 1px solid var(--line);
		font-size: 0.85rem;
	}
	.tab {
		padding: 4px 12px;
		color: var(--dim);
		text-shadow: none;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.tab.on {
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		box-shadow: inset 0 -1px 0 var(--cool-a);
	}
	.badge {
		padding: 0 5px;
		background: #0b2a22;
	}
	.body {
		padding: 12px max(16px, calc((100vw - 1248px) / 2));
	}
	p {
		margin: 0 0 3px;
	}
	.said {
		color: #b9ffd6;
		opacity: 0.85;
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
		animation: type var(--type) steps(var(--chars)) calc(var(--up) * 0.7) both;
	}
	.line {
		animation: show 0.01s linear calc(var(--up) * 0.7 + var(--type) + 60ms + var(--n) * var(--line)) both;
	}
	.ok {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	.cursor {
		animation: blink 0.5s steps(1) infinite;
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
</style>
