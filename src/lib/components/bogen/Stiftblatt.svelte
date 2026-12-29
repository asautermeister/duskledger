<script lang="ts">
	import { ausschnitt, BREITE, leseStrich } from '#lib/stift.ts';

	/** Handschrift zum Lesen, oben und unten auf das Geschriebene zugeschnitten */
	let { striche }: { striche: readonly string[] } = $props();
	const RAND = 40;
	let { oben, unten } = $derived(ausschnitt(striche));
</script>

<svg viewBox="0 {oben - RAND} {BREITE} {unten - oben + 2 * RAND}" role="img" aria-label="Handschrift">
	{#each new Set(striche) as s (s)}
		{#each leseStrich(s).pfade as p, i (i)}<path d={p.d} stroke-width={p.breite} />{/each}
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		margin-top: 0.35rem;
		fill: none;
		stroke: var(--pergament);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
