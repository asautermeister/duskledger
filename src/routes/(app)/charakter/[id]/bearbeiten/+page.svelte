<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { uebernimm } from '#lib/bearbeiten.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Maske from '#lib/components/maske/Maske.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { klassenfarbe } from '#lib/klassen.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
	const id = untrack(() => params.id);
	// Stand beim Öffnen: Ein Abgleich darf die Eingaben nicht überschreiben
	const basis = untrack(() => geraet.hole(id));
	const bogen = `/charakter/${id}${page.url.hash}`;

	async function speichere(bearbeitet: Charakter) {
		if (!basis || !geraet.hole(id)) return { fehler: 'Diesen Charakter gibt es nicht mehr, er wurde auf einem anderen Gerät gelöscht.' };
		await geraet.aendere(id, (jetzt) => uebernimm(basis, bearbeitet, jetzt));
		return { ziel: bogen };
	}
</script>

<svelte:head><title>{basis?.name ?? 'Charakter'} bearbeiten – Duskledger</title></svelte:head>

{#if basis}
	<h1 data-bogenklasse={klassenfarbe(basis)}>{basis.name} bearbeiten</h1>
	<Maske c={basis} vorher={basis} zurueck={bogen} {speichere} />
{:else}
	<h1>Nicht gefunden</h1>
	<a class="knopf" href="/">Zu deinen Charakteren</a>
{/if}
