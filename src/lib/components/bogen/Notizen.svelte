<script lang="ts">
	import { untrack } from 'svelte';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Haken from '#lib/components/Haken.svelte';
	import Stiftblatt from './Stiftblatt.svelte';
	import Stiftseite from './Stiftseite.svelte';
	import { datumText, sortiere, ueberschrift, type Notiz } from '#lib/notizen.ts';
	import type { Schreiber } from '#lib/schreiber.svelte.ts';
	import { gemerkteArt, merkeArt, type Schreibart } from '#lib/schreibart.ts';

	let { schreiber, c }: { schreiber: Schreiber; c: Charakter } = $props();

	/** Eine geöffnete Notiz zeigt, was in ihr steht, ein leeres Blatt das zuletzt Benutzte */
	const passend = (x: Notiz): Schreibart => (x.text.trim() ? 'text' : x.striche?.length ? 'stift' : gemerkteArt());
	let art = $state(untrack(() => passend(schreiber.notiz)));
	let radieren = $state(false);
	let loeschen = $state(false);
	let feld: HTMLElement;
	let n = $derived(schreiber.notiz);
	let liste = $derived(sortiere(c.notizen ?? []).filter((x) => x.id !== schreiber.id));

	$effect(() => schreiber.folge(c.notizen ?? []));
	$effect(() => {
		// Beim Wechsel in eine andere App wartet das iPad nicht auf die Uhr
		const weg = () => void schreiber.speichere();
		document.addEventListener('visibilitychange', weg);
		addEventListener('pagehide', weg);
		return () => {
			document.removeEventListener('visibilitychange', weg);
			removeEventListener('pagehide', weg);
			weg();
		};
	});

	function waehle(neu: Schreibart) {
		art = neu;
		radieren = false;
		merkeArt(neu);
	}

	async function schliesse() {
		await schreiber.schliesse();
		art = gemerkteArt();
		radieren = false;
	}

	async function oeffne(x: Notiz) {
		await schreiber.oeffne(x);
		art = passend(x);
		radieren = false;
		feld.scrollIntoView({ block: 'start' });
	}
</script>

<div class="notizen">
	<section class="blatt" bind:this={feld}>
		<header>
			<h2>{schreiber.id === undefined ? 'Neue Notiz' : 'Notiz'}</h2>
			{#if schreiber.id !== undefined}<button onclick={schliesse}>Fertig</button>{/if}
		</header>
		<div class="art">
			<button aria-pressed={art === 'text'} onclick={() => waehle('text')}>Text</button>
			<button aria-pressed={art === 'stift' && !radieren} onclick={() => waehle('stift')}>Stift</button>
			{#if art === 'stift'}
				<button aria-pressed={radieren} onclick={() => (radieren = !radieren)}>Radierer</button>
				<button disabled={!schreiber.kannZurueck} onclick={() => schreiber.nimmZurueck()}>Zurück</button>
			{/if}
		</div>
		{#if art === 'stift'}
			<Stiftseite {schreiber} {c} {radieren} />
			{#if n.text.trim()}<p class="leise">Zu dieser Notiz gibt es auch Text.</p>{/if}
		{:else}
			<!-- Normale, große Textfelder: Nur dort macht „Kritzeln“ auf dem iPad aus Handschrift Text -->
			<textarea aria-label="Text der Notiz" placeholder="Was ist passiert?" bind:value={() => n.text, (text) => schreiber.aendere({ text })}></textarea>
			{#if n.striche?.length}<p class="leise">Zu dieser Notiz gibt es auch Handschrift.</p>{/if}
		{/if}
		<div class="felder">
			<label>Titel <input type="text" autocomplete="off" placeholder="kann leer bleiben" bind:value={() => n.titel, (titel) => schreiber.aendere({ titel })} /></label>
			<label>Datum <input type="date" bind:value={() => n.datum ?? '', (datum) => schreiber.aendere({ datum: datum || undefined })} /></label>
		</div>
		<Haken label="Für den GM freigeben" bind:checked={() => n.fuerGm, (fuerGm) => schreiber.aendere({ fuerGm })} />
		{#if schreiber.id !== undefined}
			<div class="unten">
				<span class="leise">Speichert von selbst</span>
				<button onclick={() => (loeschen = true)}>Löschen</button>
			</div>
		{/if}
	</section>

	{#each liste as x (x.id)}
		<article>
			<header>
				<h3>{ueberschrift(x)}</h3>
				<button aria-label="{ueberschrift(x)}: bearbeiten" onclick={() => oeffne(x)}>Bearbeiten</button>
			</header>
			<p class="leise">{[datumText(x.datum), x.fuerGm ? 'für den GM freigegeben' : 'privat'].filter(Boolean).join(', ')}</p>
			{#if x.text.trim() !== ueberschrift(x)}<p class="text">{x.text}</p>{/if}
			{#if x.striche?.length}<Stiftblatt striche={x.striche} />{/if}
		</article>
	{/each}
</div>

<Dialog titel="Notiz löschen?" bind:offen={loeschen}>
	<p>„{ueberschrift(n)}“ verschwindet auf allen Geräten. Das lässt sich nicht rückgängig machen.</p>
	<div class="knoepfe">
		<button class="haupt" onclick={() => (loeschen = false)}>Behalten</button>
		<button
			onclick={() => {
				loeschen = false;
				void schreiber.loesche();
				art = gemerkteArt();
			}}>Endgültig löschen</button
		>
	</div>
</Dialog>

<style>
	.notizen {
		container-type: inline-size;
	}
	.blatt {
		display: grid;
		gap: 0.75rem;
		scroll-margin-top: 1rem;
		margin-bottom: 1rem;
	}
	header,
	.unten {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 44px;
	}
	/* Bleibt beim Schreiben auf einer langen Seite erreichbar */
	.art {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding-block: 0.5rem;
		background: var(--mitternacht);
	}
	.art button {
		padding-inline: 0.75rem;
	}
	.art button[aria-pressed='true'] {
		color: var(--gold);
		border-color: var(--gold);
	}
	textarea {
		min-height: 9rem;
		max-height: 60dvh;
		font-size: 1.125rem;
		line-height: 1.6;
		resize: vertical;
		field-sizing: content;
	}
	.felder {
		display: grid;
		gap: 0.75rem;
	}
	article {
		padding-block: 0.75rem;
		border-top: 1px solid rgb(184 173 196 / 0.35);
	}
	article header button {
		flex: none;
		padding-inline: 0.75rem;
	}
	h3,
	p {
		min-width: 0;
		margin: 0;
		overflow-wrap: anywhere;
	}
	h3 {
		font-size: 1.125rem;
		line-height: 1.3;
	}
	.text {
		margin-top: 0.35rem;
		white-space: pre-line;
	}
	@container (min-width: 30rem) {
		.felder {
			grid-template-columns: 1fr 12rem;
		}
		textarea {
			min-height: 18rem;
		}
	}
</style>
