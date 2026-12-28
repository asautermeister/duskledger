<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>Fehler – Duskledger</title></svelte:head>

<main>
	<h1>{page.status === 404 ? 'Seite nicht gefunden' : 'Etwas ist schiefgegangen'}</h1>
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
