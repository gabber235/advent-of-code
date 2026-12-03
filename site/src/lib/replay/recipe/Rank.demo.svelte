<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import Rank from './Rank.svelte';

	// Made up scores put in order one card at a time: the next card is compared with those before it,
	// then lifted over the higher ones, which slide up a place to make room.
	type Card = { id: number; score: number };
	const deal: Card[] = [42, 17, 63, 8, 35, 51, 26].map((score, id) => ({ id, score }));
	const steps: { cards: Card[]; focus: { from: number; to: number } | null; sorted: number; compares: number; moves: number }[] = [
		{ cards: deal, focus: null, sorted: 1, compares: 0, moves: 0 }
	];
	let compares = 0;
	let moves = 0;
	for (let i = 1, cards = deal; i < deal.length; i++) {
		let j = i;
		while (j > 0) {
			compares++;
			if (cards[j - 1].score <= cards[i].score) break;
			j--;
		}
		steps.push({ cards, focus: { from: j, to: i + 1 }, sorted: i, compares, moves });
		if (j < i) {
			cards = [...cards.slice(0, j), cards[i], ...cards.slice(j, i), ...cards.slice(i + 1)];
			moves++;
		}
		steps.push({ cards, focus: { from: j, to: j + 1 }, sorted: i + 1, compares, moves });
	}
	steps.push({ ...steps.at(-1)!, focus: null });

	const STEP = 900;
	const PERIOD = STEP * steps.length + 1800;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const at = $derived(steps[Math.min(steps.length - 1, Math.floor(t / STEP))]);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Rank
		label="scores put in order one card at a time"
		cards={at.cards}
		keyOf={(c) => c.id}
		text={(c) => String(c.score)}
		focus={at.focus}
		sorted={{ from: 0, to: at.sorted }}
		compares={at.compares}
		moves={at.moves}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>
