<script lang="ts">
	import { page } from '$app/state';

	/** Eigener Text aus error(404, …), sonst steht dort nur das englische „Not Found“ */
	let text = $derived(page.status === 404 && page.error?.message !== 'Not Found' ? page.error?.message : undefined);
</script>

<svelte:head><title>Fehler – Duskledger</title></svelte:head>

<main>
	<h1>{page.status === 404 ? 'Nicht gefunden' : 'Etwas ist schiefgegangen'}</h1>
	{#if text}<p>{text}</p>{/if}
	<p><a href="/">Zur Startseite</a></p>
</main>

<style>
	main {
		padding: 3rem 1.5rem;
		text-align: center;
	}
	a {
		display: inline-block;
		padding: 0.75rem 1rem;
		color: var(--gold);
	}
</style>
