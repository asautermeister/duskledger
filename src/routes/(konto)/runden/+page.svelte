<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const anzahl = (n: number) => (n === 1 ? '1 Spieler' : `${n} Spieler`);
</script>

<svelte:head><title>Runden – Duskledger</title></svelte:head>

<main class="seite">
	<h1>Runden</h1>

	{#each data.runden as r (r.id)}
		<a class="karte" href="/runden/{r.id}">
			<strong>{r.name}</strong>
			<span class="leise">{r.leite ? 'Du leitest' : `Geleitet von ${r.gm}`}, {anzahl(r.spieler)}</span>
		</a>
	{:else}
		<p class="leise">
			{data.darfLeiten ? 'Hier ist noch nichts. Leg eine Runde an und lade deine Spieler ein.' : 'Du bist in keiner Runde. Dein GM kann dir einen Einladungslink schicken.'}
		</p>
	{/each}

	{#if data.darfLeiten}
		<form method="POST" class="karte" {@attach enhance()}>
			<h2>Neue Runde</h2>
			<label>Name <input name="name" required maxlength="60" autocomplete="off" value={form?.name ?? ''} /></label>
			{#if form?.fehler}<p class="fehler" role="alert">{form.fehler}</p>{/if}
			<button class="haupt">Runde anlegen</button>
		</form>
	{/if}
</main>

<style>
	a.karte {
		gap: 0;
		padding: 0.75rem 1.25rem;
		color: var(--pergament);
		text-decoration: none;
		overflow-wrap: anywhere;
	}
</style>
