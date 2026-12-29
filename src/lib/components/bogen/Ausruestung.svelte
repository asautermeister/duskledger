<script lang="ts">
	import { pruefeGegenstand, uebernimm } from '#lib/bearbeiten.ts';
	import type { Ausruestung, Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Haken from '#lib/components/Haken.svelte';
	import GegenstandFelder from '#lib/components/maske/GegenstandFelder.svelte';
	import GegenstandVorlage from '#lib/components/nachschlagen/GegenstandVorlage.svelte';
	import GegenstandRegel from '#lib/components/nachschlagen/GegenstandRegel.svelte';
	import { brauchtEinstimmung, eingestimmtAnzahl, entferneGegenstand, MAX_EINSTIMMUNG, setzeGegenstand, wirkt, wirkungText } from '#lib/gegenstaende.ts';

	/** `aendere` schreibt auf das Gerät. Ohne sie nur zum Lesen. */
	let { c, muenzen, aendere }: { c: Charakter; muenzen: string; aendere?: (tu: (jetzt: Charakter) => Charakter) => Promise<void> } = $props();

	/** Stand beim Öffnen, damit ein Abgleich dazwischen nichts überschreibt. Ohne `stelle` ist er neu. */
	let offen = $state.raw<{ basis: Charakter; stelle?: number }>();
	let entwurf = $state<Ausruestung>({ name: '' });
	let fehler = $state.raw<string[]>([]);
	let entfernen = $state(false);

	let eingestimmt = $derived(eingestimmtAnzahl(c));

	function oeffne(stelle?: number) {
		const g = stelle === undefined ? undefined : c.ausruestung?.[stelle];
		entwurf = g ? structuredClone(g) : { name: '', angelegt: true };
		fehler = [];
		entfernen = false;
		offen = { basis: c, stelle };
	}
	const schreibe = (basis: Charakter, neu: Charakter) => aendere?.((jetzt) => uebernimm(basis, neu, jetzt));

	async function speichere() {
		if (!offen) return;
		const p = pruefeGegenstand(offen.basis, $state.snapshot(entwurf) as Ausruestung, offen.stelle);
		if (!p.ok) {
			fehler = p.fehler;
			return;
		}
		await schreibe(offen.basis, p.charakter);
		offen = undefined;
	}
	async function entferne() {
		if (offen?.stelle === undefined) return;
		await schreibe(offen.basis, entferneGegenstand(offen.basis, offen.stelle));
		offen = undefined;
	}
	const setze = (stelle: number, a: Ausruestung, teil: Partial<Ausruestung>) => schreibe(c, setzeGegenstand(c, { ...a, ...teil }, stelle));
</script>

{#if c.ausruestung?.length || muenzen || aendere}
	<section>
		<h2>Ausrüstung</h2>
		{#if muenzen}<p class="eintrag">Münzen: <strong>{muenzen}</strong></p>{/if}
		{#if eingestimmt}
			<p class={['eintrag', eingestimmt > MAX_EINSTIMMUNG && 'fehler']}>
				Eingestimmt: <strong>{eingestimmt} von {MAX_EINSTIMMUNG}</strong>{#if eingestimmt > MAX_EINSTIMMUNG}, mehr ist nach den Regeln nicht möglich{/if}
			</p>
		{/if}
		{#each c.ausruestung ?? [] as a, i (i)}
			{const wirkung = $derived(wirkungText(a.wirkung))}
			<div class="eintrag gegenstand">
				<div>
					<h3>{#if a.menge !== undefined && a.menge !== 1}{`${a.menge}× `}{/if}<GegenstandRegel name={a.name}>{a.name}{#snippet sonst()}{a.name}{/snippet}</GegenstandRegel> {#if a.seltenheit}<small>{a.seltenheit}</small>{/if}</h3>
					{#if wirkung}<p class={wirkt(a) ? 'wirkt' : 'leise'}>{wirkung}{wirkt(a) ? '' : ' (wirkt gerade nicht)'}</p>{/if}
					{#if a.notiz}<p>{a.notiz}</p>{/if}
				</div>
				{#if aendere}<button aria-label="{a.name} ändern" onclick={() => oeffne(i)}>Ändern</button>{/if}
				{#if wirkung || brauchtEinstimmung(a)}
					{#if aendere}
						<div class="haken" role="group" aria-label={a.name}>
							<Haken label="Angelegt" bind:checked={() => a.angelegt, (an) => void setze(i, a, { angelegt: an })} />
							{#if brauchtEinstimmung(a)}
								<!-- Nach dem Lösen soll der Haken stehen bleiben -->
								<Haken label="Eingestimmt" bind:checked={() => a.eingestimmt, (an) => void setze(i, a, { eingestimmt: an, einstimmung: true })} />
							{/if}
						</div>
					{:else}
						<p class="leise">{[a.angelegt ? 'angelegt' : 'nicht angelegt', ...(brauchtEinstimmung(a) ? [a.eingestimmt ? 'eingestimmt' : 'nicht eingestimmt'] : [])].join(', ')}</p>
					{/if}
				{/if}
			</div>
		{/each}
		{#if aendere}<button class="neu" onclick={() => oeffne()}>Gegenstand hinzufügen</button>{/if}
	</section>
{/if}

<Dialog titel={offen?.stelle === undefined ? 'Neuer Gegenstand' : 'Gegenstand ändern'} bind:offen={() => offen !== undefined, (o) => o || (offen = undefined)}>
	<form
		class="stapel"
		onsubmit={(ev) => {
			ev.preventDefault();
			void speichere();
		}}
	>
		{#if offen?.stelle === undefined}<GegenstandVorlage waehle={(g) => (entwurf = g)} />{/if}
		<GegenstandFelder bind:a={entwurf} />
		{#if fehler.length}
			<div role="alert">
				<strong class="fehler">Noch nicht gespeichert, bitte korrigieren:</strong>
				<ul>{#each fehler as f, i (i)}<li>{f}</li>{/each}</ul>
			</div>
		{/if}
		{#if entfernen}
			<div class="stapel" role="alert">
				<p>{offen?.basis.ausruestung?.[offen.stelle ?? -1]?.name} entfernen?</p>
				<div class="knoepfe">
					<button type="button" class="haupt" onclick={() => (entfernen = false)}>Behalten</button>
					<button type="button" onclick={entferne}>Entfernen</button>
				</div>
			</div>
		{:else}
			<div class="knoepfe">
				<button class="haupt">Speichern</button>
				{#if offen?.stelle !== undefined}<button type="button" onclick={() => (entfernen = true)}>Entfernen</button>{/if}
			</div>
		{/if}
	</form>
</Dialog>

<style>
	section {
		margin-bottom: 1.5rem;
	}
	h2 {
		padding-bottom: 0.35rem;
		border-bottom: 2px solid var(--lila);
	}
	h3,
	p {
		margin: 0;
	}
	h3 {
		font-size: inherit;
		line-height: 1.3;
	}
	p {
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.eintrag {
		padding-block: 0.6rem;
		border-bottom: 1px solid var(--violett);
		break-inside: avoid;
	}
	.gegenstand {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
		column-gap: 0.75rem;
	}
	.haken {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		column-gap: 1.5rem;
	}
	small {
		margin-left: 0.25rem;
	}
	.wirkt {
		color: var(--lila-hell);
	}
	.neu {
		margin-top: 0.75rem;
		color: var(--gold);
	}
	ul {
		margin: 0.25rem 0 0;
		padding-left: 1.25rem;
	}
</style>
