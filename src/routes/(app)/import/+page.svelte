<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { leseCharakter } from '#lib/charakter.ts';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { aktualisiere, entfaellt, klassenText } from '#lib/import.ts';
	import { MAX_BYTES } from '#lib/schnittstelle.ts';

	let text = $state('');
	let p = $derived(text.trim() ? leseCharakter(text) : null);
	// Der Server nimmt nichts Größeres an, etwas Luft bleibt für neue Notizen
	let zuGross = $derived(p?.ok === true && new Blob([JSON.stringify(p.charakter)]).size > MAX_BYTES * 0.9);
	let gleicherName = $derived(p?.ok ? geraet.charaktere.find(({ c }) => c.name === p.charakter.name)?.id : undefined);
	/** '' = neu anlegen, sonst dieser Charakter. Vorschlag: der, von dem man kommt, oder der mit demselben Namen */
	let ziel = $derived(page.url.searchParams.get('fuer') ?? gleicherName ?? '');
	let alt = $derived(ziel ? geraet.hole(ziel) : undefined);
	let weg = $derived(alt && p?.ok ? entfaellt(alt, aktualisiere(alt, p.charakter)) : []);

	async function datei(e: Event & { currentTarget: HTMLInputElement }) {
		const feld = e.currentTarget;
		const d = feld.files?.[0];
		if (d) text = await d.text();
		// Dieselbe Datei soll sich nach einer Korrektur noch einmal wählen lassen
		feld.value = '';
	}

	async function uebernimm() {
		if (!p?.ok || zuGross) return;
		const neu = p.charakter;
		let id = ziel;
		if (alt) await geraet.aendere(id, (c) => aktualisiere(c, neu));
		else id = await geraet.lege(neu);
		await goto(`/charakter/${id}`, { replaceState: true });
	}
</script>

<svelte:head><title>Import – Duskledger</title></svelte:head>

<h1>Import</h1>

<div class="karte">
	<label>
		Charakter einfügen
		<textarea bind:value={text} rows="7" spellcheck="false" autocapitalize="off" placeholder={'{ "format": "charakter-v1", … }'}></textarea>
		<small>Die ganze Antwort aus dem Chat geht auch.</small>
	</label>
	<label>Oder Datei wählen <input type="file" accept=".json,application/json,text/plain" onchange={datei} /></label>
</div>

{#if p && !p.ok}
	<section class="karte" role="alert">
		<h2 class="fehler">Das passt noch nicht</h2>
		<ul>{#each p.fehler as f, i (i)}<li>{f}</li>{/each}</ul>
	</section>
{:else if p?.ok}
	<section class="karte">
		<h2>{p.charakter.name}</h2>
		<p>{p.charakter.volk}, {klassenText(p.charakter)}, {p.charakter.tp.max} TP</p>

		{#if p.verworfen.length}
			<div>
				<p>Unbekannte Felder werden nicht übernommen:</p>
				<ul>{#each p.verworfen as f, i (i)}<li>{f}</li>{/each}</ul>
			</div>
		{/if}
		{#if p.hinweise.length}
			<div>
				<p>Bitte prüfen:</p>
				<ul>{#each p.hinweise as f, i (i)}<li>{f}</li>{/each}</ul>
			</div>
		{/if}

		{#if geraet.charaktere.length}
			<label>
				Übernehmen als
				<select bind:value={ziel}>
					<option value="">Neuer Charakter</option>
					{#each geraet.charaktere as { id, c } (id)}<option value={id}>{c.name} aktualisieren ({klassenText(c)})</option>{/each}
				</select>
			</label>
		{/if}
		{#if alt}
			<p class="leise">Notizen bleiben erhalten. Porträt und Spielstand auch, wenn der Import keine eigenen hat.</p>
			{#if weg.length}<p class="fehler">Im Import fehlt und wird entfernt: {weg.join(', ')}</p>{/if}
		{/if}
		{#if zuGross}<p class="fehler" role="alert">Der Charakter ist zu groß, höchstens 2 MB gehen. Meist hilft ein kleineres Porträt.</p>{/if}
		<button class="haupt" disabled={zuGross} onclick={uebernimm}>{alt ? `${alt.name} aktualisieren` : 'Charakter anlegen'}</button>
	</section>
{/if}

<style>
	textarea {
		font-family: ui-monospace, Menlo, Consolas, monospace;
		font-size: 1rem;
		resize: vertical;
	}
	ul {
		margin: 0;
		padding-left: 1.25rem;
		overflow-wrap: anywhere;
	}
	button:disabled {
		opacity: 0.5;
	}
</style>
