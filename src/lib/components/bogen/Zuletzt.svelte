<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';

	let { bogen }: { bogen: Bogen } = $props();
</script>

<!-- Der Bereich steht immer im Dokument, sonst lesen Vorleseprogramme die erste Meldung nicht vor -->
<div class={['leiste', bogen.meldung && 'da', bogen.meldung?.hinweise.length && 'lang']}>
	<div role="status">
		{#if bogen.meldung}
			<p class="leise">{bogen.meldung.text}</p>
			{#each bogen.meldung.hinweise as h (h)}<p class="hinweis">{h}</p>{/each}
		{/if}
	</div>
	{#if bogen.kannZurueck}
		<button aria-label="Zurücknehmen: {bogen.kannZurueck}" onclick={() => bogen.nimmZurueck()}>Zurücknehmen</button>
	{/if}
</div>

<style>
	.leiste {
		position: sticky;
		bottom: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.da {
		margin-inline: -1rem;
		padding: 0.6rem 1rem calc(0.6rem + env(safe-area-inset-bottom));
		background: var(--mitternacht);
		border-top: 1px solid var(--gold);
	}
	/* Hinweise brauchen auf dem Handy die ganze Breite */
	@media (max-width: 40rem) {
		.lang {
			flex-wrap: wrap;
			justify-content: end;
			row-gap: 0.4rem;
		}
		.lang > div {
			flex-basis: 100%;
		}
	}
	p {
		margin: 0;
	}
	.hinweis {
		font-weight: 600;
		line-height: 1.35;
	}
	button {
		flex: none;
	}
</style>
