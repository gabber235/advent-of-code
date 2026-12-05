<script lang="ts">
	import { stage, type CodeLink } from '#lib/replay/index.js';
	import Chips from './Chips.svelte';
	import ColorRing from './ColorRing.svelte';
	import InputText from './InputText.svelte';
	import Piles from './Piles.svelte';
	import Result from './Result.svelte';
	import script from './staging';

	/** Day 2: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet chips(view: stage.ActorView)}<Chips {view} />{/snippet}
{#snippet ring(view: stage.ActorView)}<ColorRing {view} />{/snippet}
{#snippet piles(view: stage.ActorView)}<Piles {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

<!-- A colour shows its chip with its name beside it (the watch has room: day 2 watches at most two names). -->
{#snippet value({ value, mine }: stage.WatchEntry)}<stage.WatchValue {value} {mine} named />{/snippet}

<stage.StageReplay {link} year={2026} day={2} {script} renderers={{ input, chips, ring, piles, result }} {value} />
