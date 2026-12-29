<script lang="ts">
	import { SELTENHEITEN } from '#lib/charakter.ts';
	import GegenstandEintrag from '#lib/components/nachschlagen/GegenstandEintrag.svelte';
	import MagischEintrag from '#lib/components/nachschlagen/MagischEintrag.svelte';
	import Quelle from '#lib/components/nachschlagen/Quelle.svelte';
	import Stufentabelle from '#lib/components/nachschlagen/Stufentabelle.svelte';
	import Text from '#lib/components/nachschlagen/Text.svelte';
	import ZauberEintrag from '#lib/components/nachschlagen/ZauberEintrag.svelte';
	import { gradText, ladeWerk, schluessel, seltenheitText, sucheGegenstaende, sucheMagisches, sucheMerkmale, sucheRegeln, sucheZauber } from '#lib/nachschlagen.ts';

	const BEREICHE = [
		['Zauber', 'Zauber'],
		['Zustände', 'Zustände'],
		['Kampfregeln', 'Kampfregeln'],
		['Klassen', 'Klassen'],
		['Magisch', 'Magische Gegenstände'],
		['Waffe', 'Waffen'],
		['Rüstung', 'Rüstungen'],
		['Ausrüstung', 'Ausrüstung'],
		['Werkzeug', 'Werkzeuge'],
		['Paket', 'Ausrüstungspakete']
	] as const;

	let suche = $state('');
	let bereich = $state('');
	/** Den Grad gibt es nur bei Zaubern, die Klasse auch bei ihren Merkmalen */
	let mitZaubern = $derived(!bereich || bereich === 'Zauber');
	let mitKlasse = $derived(mitZaubern || bereich === 'Klassen');
	let klasse = $state('');
	let grad = $state('');
	let seltenheit = $state('');
</script>

<svelte:head><title>Nachschlagen – Duskledger</title></svelte:head>

<h1>Nachschlagen</h1>

{#await ladeWerk() then werk}
	{const zauber = $derived(!mitZaubern ? [] : sucheZauber(werk, { suche, klasse: klasse || undefined, grad: grad === '' ? undefined : Number(grad) }))}
	{const zustaende = $derived((bereich && bereich !== 'Zustände') || (mitZaubern && (klasse || grad)) ? [] : werk.zustaende.filter((z) => schluessel(z.name).includes(schluessel(suche))))}
	{const kampfregeln = $derived((bereich && bereich !== 'Kampfregeln') || (mitZaubern && (klasse || grad)) ? [] : sucheRegeln(werk, suche))}
	{const klassen = $derived((bereich && bereich !== 'Klassen') || (mitZaubern && grad) ? [] : sucheMerkmale(werk, suche, klasse))}
	{const gegenstaende = $derived(mitZaubern && (bereich || klasse || grad) ? [] : sucheGegenstaende(werk, suche, bereich))}
	{const magisches = $derived((bereich && bereich !== 'Magisch') || (mitZaubern && (klasse || grad)) ? [] : sucheMagisches(werk, suche, bereich ? seltenheit : ''))}
	<search>
		<label class="suche">Suche <input type="search" autocomplete="off" enterkeyhint="search" bind:value={suche} /></label>
		<label class="suche">
			Bereich
			<select bind:value={bereich}>
				<option value="">Alles</option>
				{#each BEREICHE as [wert, name] (wert)}<option value={wert}>{name}</option>{/each}
			</select>
		</label>
		{#if mitKlasse}
			<label class={{ suche: !mitZaubern }}>
				Klasse
				<select bind:value={klasse}>
					<option value="">Alle</option>
					{#each werk.klassen as k (k.name)}<option>{k.name}</option>{/each}
				</select>
			</label>
		{/if}
		{#if mitZaubern}
			<label>
				Grad
				<select bind:value={grad}>
					<option value="">Alle</option>
					<option value="0">Zaubertricks</option>
					{#each { length: 9 }, i (i)}<option value={String(i + 1)}>Grad {i + 1}</option>{/each}
				</select>
			</label>
		{/if}
		{#if bereich === 'Magisch'}
			<label class="suche">
				Seltenheit
				<select bind:value={seltenheit}>
					<option value="">Alle</option>
					<!-- Artefakte enthält das SRD in dieser Liste nicht -->
					{#each SELTENHEITEN.filter((s) => s !== 'Artefakt') as s (s)}<option>{s}</option>{/each}
				</select>
			</label>
		{/if}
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
	{#if kampfregeln.length}
		<section>
			<h2>Kampfregeln <span class="leise">{kampfregeln.length}</span></h2>
			{#each kampfregeln as r (r.name)}
				<details>
					<summary><strong>{r.name}</strong>{#if r.gruppe !== r.name}<small>{r.gruppe}</small>{/if}</summary>
					<Text text={r.text} />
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
	{#each klassen as { klasse: k, merkmale } (k.name)}
		<section>
			<h2>{k.name} <span class="leise">{suche ? merkmale.length : ''}</span></h2>
			{#if !suche}
				<details>
					<summary><strong>Stufentabelle</strong></summary>
					<Stufentabelle klasse={k} />
				</details>
			{/if}
			<!-- Klasse und Unterklasse können gleich heißende Merkmale haben -->
			{#each merkmale as m, i (`${m.name}${i}`)}
				<details>
					<summary><strong>{m.name}</strong>{#if m.stufe || m.gruppe}<small>{[m.gruppe !== m.name && m.gruppe, m.stufe && `Stufe ${m.stufe}`].filter(Boolean).join(', ')}</small>{/if}</summary>
					<Text text={m.text} />
				</details>
			{/each}
		</section>
	{/each}
	{#if magisches.length}
		<section>
			<h2>Magische Gegenstände <span class="leise">{magisches.length}</span></h2>
			{#each magisches as m (m.name)}
				<details>
					<summary><strong>{m.name}</strong><small>{m.kategorie}, {seltenheitText(m)}</small></summary>
					<MagischEintrag {m} />
				</details>
			{/each}
		</section>
	{/if}
	{#each BEREICHE.slice(5) as [art, titel] (art)}
		{const treffer = $derived(gegenstaende.filter((g) => g.art === art))}
		{#if treffer.length}
			<section>
				<h2>{titel} <span class="leise">{treffer.length}</span></h2>
				{#each treffer as g (g.name)}
					<details>
						<summary><strong>{g.name}</strong><small>{[g.gruppe, g.schaden, g.rk && `RK ${g.rk}`, g.kosten].filter(Boolean).join(', ')}</small></summary>
						<GegenstandEintrag {g} {werk} />
					</details>
				{/each}
			</section>
		{/if}
	{/each}
	{#if !zauber.length && !zustaende.length && !kampfregeln.length && !klassen.length && !gegenstaende.length && !magisches.length}
		<p role="status">Nichts gefunden. Enthalten sind nur die frei verfügbaren Regeln, nicht alles aus den Büchern.</p>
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
		/* Über 1000 Einträge: nur zeichnen, was zu sehen ist */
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
		padding-block: 0.35rem;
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
