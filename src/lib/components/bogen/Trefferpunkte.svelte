<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Haken from '#lib/components/Haken.svelte';
	import Regel from '#lib/components/nachschlagen/Regel.svelte';
	import { heile, leseStand, schaden, setzeTemporaereTp, stabilisiere, todeswurf } from '#lib/spielstand.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();

	let s = $derived(leseStand(c));
	let eingabe = $state('');
	let kritisch = $state(false);
	let menge = $derived(/^\d{1,4}$/.test(eingabe.trim()) ? Number(eingabe) : null);

	const LAGE = { wach: '', stirbt: 'Bewusstlos', stabil: 'Stabil, aber bewusstlos', tot: 'Tot' };

	async function trageEin(art: 'schaden' | 'heilung' | 'temporaer') {
		if (menge === null) return;
		const n = menge;
		const krit = kritisch;
		eingabe = '';
		kritisch = false;
		if (art === 'schaden') await bogen?.tue(`${n} Schaden`, (c) => schaden(c, n, krit));
		else if (art === 'heilung') await bogen?.tue(`${n} geheilt`, (c) => heile(c, n));
		else await bogen?.tue(`Temporäre TP auf ${n} gesetzt`, (c) => setzeTemporaereTp(c, n));
	}
</script>

<section>
	<div class="stand">
		<h2>Trefferpunkte</h2>
		<p>
			{#if s.tpTemporaer}<span class="temp">+{s.tpTemporaer} temporär</span>{/if}
			<strong>{s.tp}</strong> / {c.tp.max}
		</p>
	</div>
	<div class="balken" aria-hidden="true"><div style:width="{(100 * s.tp) / c.tp.max}%"></div></div>
	{#if bogen}
		<div class="eingabe">
			<button class="schaden" disabled={menge === null} onclick={() => trageEin('schaden')}>Schaden</button>
			<!-- Textfeld statt Zahlenfeld, damit auch „Kritzeln“ mit dem Stift hineinschreiben kann -->
			<input type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="0" aria-label="Punkte" bind:value={eingabe} />
			<button class="heilung" disabled={menge === null} onclick={() => trageEin('heilung')}>Heilung</button>
		</div>
		{#if menge !== null}
			<button onclick={() => trageEin('temporaer')}>Als temporäre TP eintragen</button>
		{/if}
	{/if}

	{#if s.lage !== 'wach'}<p class="fehler"><strong>{LAGE[s.lage]}</strong></p>{/if}
	{#if s.lage === 'stirbt' && !bogen}
		<p>Todesrettung: {s.todeswuerfe.erfolge} von 3 Erfolgen, {s.todeswuerfe.fehlschlaege} von 3 Fehlschlägen</p>
	{:else if s.lage === 'stirbt'}
		<p>Todesrettung: W20 würfeln, ab 10 ein Erfolg.</p>
		<div class="tod">
			<button class="gut" onclick={() => bogen?.tue('Todesrettung: Erfolg', (c) => todeswurf(c, 'erfolg'))}>Erfolg, {s.todeswuerfe.erfolge} von 3</button>
			<button class="schlecht" onclick={() => bogen?.tue('Todesrettung: Fehlschlag', (c) => todeswurf(c, 'fehlschlag'))}>
				Fehlschlag, {s.todeswuerfe.fehlschlaege} von 3
			</button>
			<button onclick={() => bogen?.tue('Todesrettung: 20 gewürfelt', (c) => todeswurf(c, 'zwanzig'))}>20 gewürfelt</button>
			<button onclick={() => bogen?.tue('Todesrettung: 1 gewürfelt', (c) => todeswurf(c, 'eins'))}>1 gewürfelt</button>
			<button class="breit" onclick={() => bogen?.tue('Stabilisiert', stabilisiere)}>Von anderen stabilisiert</button>
		</div>
	{/if}
	{#if s.lage === 'stirbt'}<Regel name="Todesrettungswürfe">Regeltext</Regel>{/if}
	{#if bogen && s.tp === 0 && s.lage !== 'tot'}
		<Haken label="Schaden durch kritischen Treffer" bind:checked={kritisch} />
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.6rem;
	}
	.stand {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	h2 {
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	p {
		margin: 0;
	}
	.stand p {
		font-size: 1.25rem;
		line-height: 1.1;
		color: var(--gedaempft);
	}
	.stand strong {
		font-size: 2.5rem;
		line-height: 1;
		color: var(--pergament);
	}
	.temp {
		margin-right: 0.5rem;
		font-size: 1rem;
		color: var(--heilung-hell);
	}
	.balken {
		height: 0.6rem;
		overflow: hidden;
		background: var(--violett);
		border-radius: 0.3rem;
	}
	.balken div {
		height: 100%;
		background: var(--glut);
		border-radius: 0.3rem;
		transition: width 0.2s;
	}
	.eingabe {
		display: grid;
		grid-template-columns: 1fr 5.25rem 1fr;
		gap: 0.5rem;
	}
	.eingabe > * {
		min-height: 48px;
	}
	.eingabe input {
		padding: 0;
		font-size: 1.25rem;
		font-weight: 600;
		text-align: center;
	}
	.schaden {
		color: var(--mitternacht);
		background: var(--glut-hell);
		border-color: var(--glut-hell);
	}
	.heilung {
		color: var(--mitternacht);
		background: var(--heilung-hell);
		border-color: var(--heilung-hell);
	}
	.tod {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}
	.tod button {
		padding-inline: 0.5rem;
	}
	.gut {
		color: var(--heilung-hell);
		border-color: var(--heilung-hell);
	}
	.schlecht {
		color: var(--glut-hell);
		border-color: var(--glut-hell);
	}
	.breit {
		grid-column: 1 / -1;
	}
</style>
