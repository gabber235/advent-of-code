<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { keyName, keymap, type Shortcut } from '#lib/keys.svelte.js';
	import Terminal, { directory, prompt } from './Terminal.svelte';

	/**
	 * The `?` key help, printed by the site's terminal: it slides up, types `help`, and lists every key
	 * that does something on this page right now, by section. The page stays usable behind it; `?`,
	 * Escape or a click sends it back down. It lists what the keymap holds, so it always matches the
	 * keys.
	 */
	let { open = $bindable(false) }: { open?: boolean } = $props();

	// Going to another page hands the bottom of the screen to the page transition.
	onNavigate(() => {
		open = false;
	});

	const DOWN_MS = 420;
	/** Shown while open and while sliding back down. */
	let shown = $state(false);
	let leaving = $state(false);
	let turn = 0;
	$effect(() => {
		if (open) {
			turn++;
			shown = true;
			leaving = false;
			return;
		}
		if (!shown) return;
		const mine = turn;
		leaving = true;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		setTimeout(() => mine === turn && (shown = false), reduced ? 0 : DOWN_MS);
	});

	const groups = $derived.by(() => {
		const by = new Map<string, Shortcut[]>();
		for (const s of keymap.active) by.set(s.group, [...(by.get(s.group) ?? []), s]);
		// The page's own sections first, the keys that work everywhere last.
		const order = ['day', 'replay', 'year', 'site'];
		const rank = (g: string) => (order.includes(g) ? order.indexOf(g) : order.length - 1);
		return [...by].sort(([a], [b]) => rank(a) - rank(b));
	});
	const here = $derived(directory(page.url.pathname));
	/** Where each section's first line falls in the printing order. */
	const starts = $derived(groups.reduce<number[]>((at, _, i) => [...at, i ? at[i - 1] + groups[i - 1][1].length + 1 : 0], []));
	const total = $derived(groups.reduce((n, [, list]) => n + list.length + 1, 0));
</script>

{#if shown}
	<Terminal tab={here} label="Keyboard shortcuts" hint="? or esc to close" {leaving} ondismiss={() => (open = false)} style="--chars: 4; --line: 28ms">
		<p>{@render prompt(here)} <span class="command">help</span></p>
		<div class="groups">
			{#each groups as [group, list], g (group)}
				<section>
					<p class="line head" style:--n={starts[g]}><span class="dim">#</span> {group}</p>
					{#each list as s, i (s.label)}
						<p class="line row" style:--n={starts[g] + i + 1}>
							<span class="keys">{#each s.keys as k, j (k)}{#if j}<span class="dim">/</span>{/if}<kbd>{keyName(k)}</kbd>{/each}</span>
							<span class="said">{s.label}</span>
						</p>
					{/each}
				</section>
			{/each}
		</div>
		<p class="line" style:--n={total}><span class="dim">tab moves between controls · enter opens</span></p>
		<p class="line" style:--n={total + 1}>{@render prompt(here)} <span class="cursor"></span></p>
	</Terminal>
{/if}

<style>
	/* Sections side by side where there is room, so the panel stays low. */
	.groups {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 4px 32px;
		margin: 8px 0;
	}
	.head {
		color: var(--warm-a);
	}
	.row {
		display: grid;
		grid-template-columns: 10ch 1fr;
		gap: 12px;
	}
	.keys {
		white-space: nowrap;
	}
	kbd {
		color: var(--cool-b);
		font-family: inherit;
	}
	.said {
		color: #b9ffd6;
	}
</style>
