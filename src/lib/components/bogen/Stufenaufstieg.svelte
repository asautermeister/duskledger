<script lang="ts">
	import { naechsteStufen } from '#lib/aufstieg.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Text from '#lib/components/nachschlagen/Text.svelte';
	import { ladeWerk, type Werk } from '#lib/nachschlagen.ts';

	/** Zeigt je Klasse, was auf der nächsten Stufe dazukommt. Eingetragen wird es unter `bearbeiten`. */
	let { c, bearbeiten }: { c: Charakter; bearbeiten: string } = $props();

	let werk = $state.raw<Werk>();
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let stufen = $derived(werk ? naechsteStufen(werk, c) : []);
	let offen = $state(false);
</script>

{#if stufen.length}
	<button onclick={() => (offen = true)}>Nächste Stufe ansehen</button>
	<Dialog titel="Nächste Stufe" bind:offen>
		{#if stufen.length > 1}<p>Du steigst in einer deiner Klassen auf:</p>{/if}
		{#each stufen as s, i (i)}
			<section>
				<h3>{s.klasse} {s.stufe}</h3>
				<dl>
					{#each s.werte as w (w.name)}
						<div>
							<dt>{w.name}</dt>
							<dd>{#if w.alt}<span class="alt">{w.alt} <span aria-hidden="true">→</span><span class="nur-vorlesen">wird zu</span></span>{/if}{w.neu}</dd>
						</div>
					{/each}
				</dl>
				{#each s.merkmale as m (m.name)}
					<details>
						<summary>{m.name}</summary>
						{#each m.texte as t (t.name)}<Text text={t.text} />{/each}
					</details>
				{/each}
				{#each s.hinweise as h (h)}<p class="leise">{h}</p>{/each}
			</section>
		{/each}
		<a class="knopf" href={bearbeiten}>Im Bogen eintragen</a>
	</Dialog>
{/if}

<style>
	button {
		width: 100%;
	}
	h3,
	p {
		margin: 0;
	}
	h3 {
		font-size: 1.0625rem;
		color: var(--gold);
	}
	section {
		display: grid;
		gap: 0.5rem;
	}
	dl {
		margin: 0;
	}
	dl div {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.75rem;
		padding-block: 0.4rem;
		line-height: 1.35;
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	dt,
	.alt {
		color: var(--gedaempft);
	}
	dd {
		margin: 0;
		font-weight: 600;
	}
	.alt {
		margin-right: 0.25rem;
		font-weight: 400;
	}
	details {
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 46px;
		font-weight: 600;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		margin-right: 0.2rem;
		content: '';
		border: solid var(--gold);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
	}
	details[open] > summary::after {
		rotate: 225deg;
	}
</style>
