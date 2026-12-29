<script lang="ts">
	import Portrait from '#lib/components/Portrait.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { klassenText } from '#lib/import.ts';
	import { klassenfarbe } from '#lib/klassen.ts';
</script>

<svelte:head><title>Duskledger</title></svelte:head>

<h1>Charaktere</h1>

{#each geraet.charaktere as { id, c } (id)}
	<a class="karte" data-klasse={klassenfarbe(c)} href="/charakter/{id}">
		<Portrait {c} />
		<span><strong>{c.name}</strong><span class="leise">{c.volk}, {klassenText(c)}</span></span>
	</a>
{:else}
	<p class="leise">Hier ist noch nichts. Lass dir im Claude-Chat einen Charakter im Format charakter-v1 erstellen und importiere ihn, oder leg selbst einen an.</p>
{/each}

<div class="knoepfe">
	<a class="knopf haupt" href="/import">Charakter importieren</a>
	<a class="knopf" href="/charakter/neu">Neu anlegen</a>
	<!-- Braucht den Server: Ganz neu laden, dann zeigt der Service Worker offline seinen Hinweis -->
	<a class="knopf" href="/runden" data-sveltekit-reload>Runden</a>
</div>

<style>
	.karte {
		display: flex;
		align-items: center;
		padding: 0.75rem;
		border-left: 4px solid var(--klasse);
		color: var(--pergament);
		text-decoration: none;
	}
	.karte > span {
		display: grid;
		min-width: 0;
		overflow-wrap: anywhere;
	}
</style>
