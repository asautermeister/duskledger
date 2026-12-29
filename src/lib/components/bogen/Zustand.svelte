<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import { beendeKonzentration, leseStand } from '#lib/spielstand.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();
	let s = $derived(leseStand(c));
</script>

{#if s.konzentration}
	<div class="konzentration">
		<span>Konzentration: <strong>{s.konzentration}</strong></span>
		{#if bogen}<button onclick={() => bogen?.tue(`Konzentration auf „${s.konzentration}“ beendet`, beendeKonzentration)}>Beenden</button>{/if}
	</div>
{/if}
{#if s.zustaende.length}<p>Zustände: <strong>{s.zustaende.join(', ')}</strong></p>{/if}

<style>
	.konzentration {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-inline: -1rem;
		min-height: 46px;
		padding: 0.15rem 0.25rem 0.15rem 1rem;
		color: var(--mitternacht);
		background: var(--lila-hell);
	}
	.konzentration span {
		min-width: 0;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	button {
		flex: none;
		padding-inline: 0.75rem;
		color: inherit;
		border: 0;
		text-decoration: underline;
	}
	p {
		margin: 0.75rem 0 0;
		color: var(--glut-hell);
	}
	@container bogen (min-width: 50rem) {
		.konzentration {
			margin: 0.75rem 0 0;
			border-radius: 0.5rem;
		}
	}
</style>
