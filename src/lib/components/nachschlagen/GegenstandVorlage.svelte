<script lang="ts">
	import type { Ausruestung } from '#lib/charakter.ts';
	import { wirkungText } from '#lib/gegenstaende.ts';
	import { ladeWerk, sucheVorlagen, type Werk } from '#lib/nachschlagen.ts';

	/** Suche im Nachschlagewerk, ein Treffer füllt die Felder darunter aus */
	let { waehle }: { waehle: (g: Ausruestung) => void } = $props();

	const HOECHSTENS = 8;
	let werk = $state.raw<Werk>();
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let suche = $state('');
	let gewaehlt = $state('');
	let treffer = $derived(werk ? sucheVorlagen(werk, suche) : []);

	function uebernimm(g: Ausruestung) {
		waehle(structuredClone(g));
		gewaehlt = g.name;
		suche = '';
	}
</script>

{#if werk}
	<div>
		<label>
			Aus dem Nachschlagewerk
			<input
				type="search"
				autocomplete="off"
				placeholder="Name suchen, etwa Elfenumhang"
				bind:value={suche}
				onkeydown={(ev) => {
					// Sonst speichert Enter den noch leeren Gegenstand
					if (ev.key === 'Enter') ev.preventDefault();
				}}
			/>
		</label>
		{#if treffer.length}
			<ul>
				{#each treffer.slice(0, HOECHSTENS) as v (v.gegenstand.name)}
					{const wirkung = $derived(wirkungText(v.gegenstand.wirkung))}
					<li><button type="button" onclick={() => uebernimm(v.gegenstand)}><strong>{v.gegenstand.name}</strong><small>{v.hinweis}{wirkung ? `: ${wirkung}` : ''}</small></button></li>
				{/each}
			</ul>
		{/if}
		<p class="leise" role="status">
			{#if treffer.length > HOECHSTENS}{treffer.length - HOECHSTENS} weitere, bitte genauer suchen
			{:else if suche.trim() && !treffer.length}Nichts gefunden, trag ihn unten selbst ein
			{:else if gewaehlt && !suche}„{gewaehlt}“ eingetragen, unten anpassen und speichern{/if}
		</p>
	</div>
{/if}

<style>
	ul {
		margin: 0.5rem 0 0;
		padding: 0;
		list-style: none;
	}
	li button {
		display: grid;
		justify-content: stretch;
		width: 100%;
		padding: 0.5rem 0;
		text-align: left;
		line-height: 1.35;
		border: 0;
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
		border-radius: 0;
		overflow-wrap: anywhere;
	}
	p {
		margin: 0.35rem 0 0;
	}
	p:empty {
		display: none;
	}
</style>
