<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Kopf from '#lib/components/Kopf.svelte';
	import NeueVersion from '#lib/components/NeueVersion.svelte';
	import { geraet, type Lage } from '#lib/geraet.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => geraet.starte());

	const LAGE: Record<Lage, string> = {
		gespeichert: 'Gespeichert',
		uebertraegt: 'Wird übertragen',
		offline: 'Offline',
		abgemeldet: 'Abgemeldet',
		abgelehnt: 'Nicht übertragen'
	};
	let wartet = $derived(geraet.offen > 0 && (geraet.lage === 'offline' || geraet.lage === 'abgemeldet'));
</script>

<Kopf rolle={geraet.konto?.rolle ?? 'spieler'}>
	<span class={['lage', geraet.lage]} role="status">{LAGE[geraet.lage]}{wartet ? ', nur hier' : ''}</span>
</Kopf>

<main class={['seite', page.route.id === '/(app)/charakter/[id]' && 'breit']}>
	<NeueVersion />
	{#if geraet.speicherFehler}
		<p class="karte fehler" role="alert">
			Dieser Browser konnte nichts speichern. Öffne Duskledger nicht im privaten Modus, schaffe Platz auf dem Gerät und lade die Seite neu.
		</p>
	{/if}
	{#if geraet.lage === 'abgemeldet' && geraet.konto}
		<p class="karte">
			Du bist abgemeldet. Alles bleibt auf diesem Gerät und wird nach dem Anmelden übertragen.
			<a class="knopf haupt" href="/login?ziel={encodeURIComponent(page.url.pathname)}" data-sveltekit-reload>Anmelden</a>
		</p>
	{/if}
	{#each geraet.meldungen as m (m)}
		<section class="karte" role="status">
			<p>{m.text}</p>
			{#if m.einzelheiten}
				<details>
					<summary>Einzelheiten</summary>
					<ul>{#each m.einzelheiten as e, i (i)}<li>{e}</li>{/each}</ul>
				</details>
			{/if}
			<div><button onclick={() => geraet.schliesse(m)}>Verstanden</button></div>
		</section>
	{/each}

	{#if geraet.bereit}
		{@render children()}
	{:else if geraet.lage === 'offline'}
		<p>Für die erste Anmeldung auf diesem Gerät muss der Server erreichbar sein.</p>
	{/if}
</main>

<style>
	.lage {
		/* Ohne Mindestbreite, damit der Kopf auf dem Handy eine Zeile bleibt */
		flex: 1 1 0;
		font-size: 0.875rem;
		line-height: 1.2;
		color: var(--gedaempft);
	}
	.gespeichert {
		color: var(--heilung-hell);
	}
	.offline,
	.abgemeldet,
	.abgelehnt {
		color: var(--glut-hell);
	}
	summary {
		display: flex;
		align-items: center;
		min-height: 44px;
		cursor: pointer;
	}
	ul {
		margin: 0;
		padding-left: 1.25rem;
	}
	li {
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
</style>
