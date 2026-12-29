<script lang="ts">
	import Quelle from '#lib/components/nachschlagen/Quelle.svelte';
	import Text from '#lib/components/nachschlagen/Text.svelte';
	import ZauberEintrag from '#lib/components/nachschlagen/ZauberEintrag.svelte';
	import { gradText, ladeWerk, schluessel, sucheZauber } from '#lib/nachschlagen.ts';

	let suche = $state('');
	let klasse = $state('');
	let grad = $state('');
</script>

<svelte:head><title>Nachschlagen – Duskledger</title></svelte:head>

<h1>Nachschlagen</h1>

{#await ladeWerk() then werk}
	{const zauber = $derived(sucheZauber(werk, { suche, klasse: klasse || undefined, grad: grad === '' ? undefined : Number(grad) }))}
	{const zustaende = $derived(klasse || grad ? [] : werk.zustaende.filter((z) => schluessel(z.name).includes(schluessel(suche))))}
	<search>
		<label class="suche">Suche <input type="search" autocomplete="off" enterkeyhint="search" bind:value={suche} /></label>
		<label>
			Klasse
			<select bind:value={klasse}>
				<option value="">Alle</option>
				{#each [...new Set(werk.zauber.flatMap((z) => z.klassen))].sort() as k (k)}<option>{k}</option>{/each}
			</select>
		</label>
		<label>
			Grad
			<select bind:value={grad}>
				<option value="">Alle</option>
				<option value="0">Zaubertricks</option>
				{#each { length: 9 }, i (i)}<option value={String(i + 1)}>Grad {i + 1}</option>{/each}
			</select>
		</label>
	</search>

	{#if zustaende.length}
		<section>
			<h2>Zustände</h2>
			{#each zustaende as z (z.name)}
				<details>
					<summary><strong>{z.name}</strong></summary>
					<Text text={z.text} />
				</details>
			{/each}
		</section>
	{/if}
	{#if zauber.length}
		<section>
			<h2>Zauber <span class="leise">{zauber.length}</span></h2>
			{#each zauber as z (z.name)}
				<details>
					<summary><strong>{z.name}</strong><small>{gradText(z)}</small></summary>
					<ZauberEintrag {z} />
				</details>
			{/each}
		</section>
	{/if}
	{#if !zauber.length && !zustaende.length}
		<p role="status">Nichts gefunden. Enthalten sind nur die frei verfügbaren Regeln, nicht alle Zauber aus den Büchern.</p>
	{/if}
	<Quelle />
{:catch}
	<p class="fehler" role="alert">Das Nachschlagewerk ließ sich nicht laden. Öffne die Seite einmal mit Verbindung zum Server.</p>
{/await}

<style>
	search {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
	}
	.suche {
		grid-column: 1 / -1;
	}
	section {
		margin-bottom: 1.5rem;
	}
	h2 {
		padding-bottom: 0.35rem;
		border-bottom: 2px solid var(--lila);
	}
	details {
		border-bottom: 1px solid var(--violett);
		/* 319 Einträge: nur zeichnen, was zu sehen ist */
		content-visibility: auto;
		contain-intrinsic-block-size: auto 60px;
	}
	details[open] {
		padding-bottom: 0.5rem;
	}
	summary {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-content: center;
		min-height: 60px;
		line-height: 1.35;
		cursor: pointer;
		list-style: none;
		overflow-wrap: anywhere;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		grid-area: 1 / 2 / 3;
		align-self: center;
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
