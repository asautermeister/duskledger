<script lang="ts">
	import { stufenwerte, type Klasse } from '#lib/nachschlagen.ts';

	/** Eine Zeile je Stufe statt der breiten Tabelle aus dem SRD, damit alles aufs Handy passt */
	let { klasse }: { klasse: Klasse } = $props();
</script>

<ol>
	{#each klasse.stufen as s, i (i)}
		{const werte = $derived(stufenwerte(s))}
		<li>
			<span class="stufe"><span class="nur-vorlesen">Stufe </span>{i + 1}</span>
			<div>
				{#if s.merkmale.length}<span>{s.merkmale.join(', ')}</span>{/if}
				{#if werte}<small>{werte}</small>{/if}
			</div>
		</li>
	{/each}
</ol>

<style>
	ol {
		margin: 0 0 0.75rem;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: 2.25rem minmax(0, 1fr);
		padding-block: 0.4rem;
		line-height: 1.35;
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	.stufe {
		font-weight: 600;
		color: var(--gold);
	}
	small {
		display: block;
	}
</style>
