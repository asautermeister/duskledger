<script lang="ts">
	import Passwortfeld from '#lib/components/Passwortfeld.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Anmelden – Duskledger</title></svelte:head>

<main class="seite schmal">
	<img src="/icon-512.png" alt="" width="112" height="112" />
	<h1>Duskledger</h1>
	<form method="POST" class="karte">
		<label>Name <input name="name" required autocomplete="username" autocapitalize="words" value={form?.name ?? ''} /></label>
		<label>Passwort <Passwortfeld name="passwort" autocomplete="current-password" /></label>
		{#if form?.fehler}<p class="fehler" role="alert">{form.fehler}</p>{/if}
		<button class="haupt">Anmelden</button>
		<p class="leise">Passwort vergessen? Der Admin kann dir einen Link für ein neues schicken.</p>
	</form>
</main>

<style>
	img {
		display: block;
		margin: 1rem auto 0;
	}
	h1 {
		margin: 0.75rem 0 1.5rem;
		text-align: center;
		color: var(--gold);
	}
</style>
