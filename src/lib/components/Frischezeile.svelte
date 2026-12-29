<script lang="ts">
	import type { Frisch } from '#lib/frisch.svelte.ts';

	let { frisch }: { frisch: Frisch<unknown> } = $props();
	let zeit = $derived(frisch.seit.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
</script>

<p class={frisch.lage === 'aktuell' ? 'leise' : 'fehler'} role="status">
	{#if frisch.lage === 'aktuell'}
		Aktualisiert sich von selbst
	{:else if frisch.lage === 'offline'}
		Keine Verbindung, Stand von {zeit} Uhr
	{:else}
		Nicht mehr verfügbar, Stand von {zeit} Uhr. Vielleicht bist du abgemeldet, oder der Charakter ist nicht mehr in der Runde.
	{/if}
</p>

<style>
	p {
		margin: 0;
	}
</style>
