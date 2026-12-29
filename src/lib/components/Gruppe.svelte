<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Überschrift und Karte um mehrere `Klappe` */
	let { titel, children }: { titel: string; children: Snippet } = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<h2 {id}>{titel}</h2>
	<div class="karte">{@render children()}</div>
</section>

<style>
	h2 {
		margin: 1.5rem 0 0.5rem;
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	.karte {
		gap: 0;
		padding: 0 1.25rem;
	}
</style>
