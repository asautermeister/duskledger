<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';
	import Portrait from '#lib/components/Portrait.svelte';
	import { klassenText } from '#lib/import.ts';
	import { klassenfarbe } from '#lib/klassen.ts';
	import { berechne, mitVorzeichen } from '#lib/werte.ts';

	let { c, sichern }: { c: Charakter; sichern?: () => void } = $props();

	let werte = $derived.by((): { kurz: string; lang: string; wert: string | number }[] => {
		const w = berechne(c);
		return [
			{ kurz: 'RK', lang: 'Rüstungsklasse', wert: w.rk ?? '–' },
			{ kurz: 'Init', lang: 'Initiative', wert: mitVorzeichen(w.initiative) },
			...(w.zauberSg === null ? [] : [{ kurz: 'SG', lang: 'Zauber-SG', wert: w.zauberSg }]),
			{ kurz: 'Passiv', lang: 'Passive Wahrnehmung', wert: w.passiveWahrnehmung }
		];
	});
</script>

<header data-bogenklasse={klassenfarbe(c)}>
	<div class="wer">
		<Portrait {c} groesse={60} rund />
		<div class="name">
			<h1>{c.name}</h1>
			<p class="leise">{klassenText(c)}{#if c.klassen.length === 1 && c.klassen[0].unterklasse}, {c.klassen[0].unterklasse}{/if}</p>
		</div>
		{#if sichern}
			<button aria-label="Laden und sichern" title="Laden und sichern" onclick={sichern}>
				<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M8 4v14M4 8l4-4 4 4M16 20V6M12 16l4 4 4-4" />
				</svg>
			</button>
		{/if}
	</div>
	<dl>
		{#each werte as w (w.kurz)}
			<div title={w.lang}>
				<dt><span aria-hidden="true">{w.kurz}</span><span class="nur-vorlesen">{w.lang}</span></dt>
				<dd>{w.wert}</dd>
			</div>
		{/each}
	</dl>
</header>

<style>
	header {
		display: grid;
		gap: 0.75rem;
		/* Bis an den Rand der Seite, schließt oben an den Kopf der App an */
		margin: -1.5rem -1rem 0;
		padding: 0.5rem 1rem 0.9rem;
		background: var(--violett);
		border-bottom: 3px solid var(--klasse);
	}
	.wer {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h1,
	p,
	dl,
	dd {
		margin: 0;
	}
	h1 {
		font-size: clamp(1.3rem, 5.4vw, 1.75rem);
	}
	p {
		line-height: 1.3;
	}
	button {
		flex: none;
		width: 44px;
		padding: 0;
	}
	dl {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		gap: 0.5rem;
	}
	dl > div {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 0.35rem;
		padding: 0.3rem 0.25rem;
		background: var(--mitternacht);
		border-radius: 0.5rem;
	}
	dt {
		position: relative;
		font-size: 0.875rem;
		color: var(--gedaempft);
	}
	dd {
		font-size: 1.2rem;
		font-weight: 600;
	}
	@container bogen (min-width: 50rem) {
		header {
			grid-template-columns: 1fr minmax(24rem, 30rem);
			align-items: center;
			border-radius: 0 0 0.75rem 0.75rem;
		}
	}
</style>
