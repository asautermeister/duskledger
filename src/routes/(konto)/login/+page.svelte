<script lang="ts">
	import Passwortfeld from '#lib/components/Passwortfeld.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let oidcFehler = $derived(
		data.oidc === 'unbekannt'
			? `Dein Konto bei ${data.anbieter} ist hier noch nicht verknüpft. Melde dich mit dem Passwort an und verknüpfe es im Profil.`
			: data.oidc === 'gesperrt'
				? 'Dieses Konto ist gesperrt.'
				: data.oidc
					? `Die Anmeldung mit ${data.anbieter} hat nicht geklappt. Versuch es noch einmal oder nimm das Passwort.`
					: ''
	);
</script>

<svelte:head><title>Anmelden – Duskledger</title></svelte:head>

<main class="seite schmal">
	<img src="/icon-512.png" alt="" width="112" height="112" />
	<h1>Duskledger</h1>
	{#if data.anbieter}
		<div class="karte">
			{#if oidcFehler && !form}<p class="fehler" role="alert">{oidcFehler}</p>{/if}
			<a class="knopf" href="/login/oidc?ziel={encodeURIComponent(data.ziel)}" data-sveltekit-reload>Mit {data.anbieter} anmelden</a>
		</div>
	{/if}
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
