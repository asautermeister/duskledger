<script lang="ts">
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Einrichtung – Duskledger</title></svelte:head>

<main class="seite schmal">
	<h1>Einrichtung</h1>
	<p>Lege dein Konto an. Du wirst damit Admin dieses Servers und kannst danach GMs einladen.</p>
	<form method="POST" class="karte">
		<label>
			Code
			<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH-JKMN" />
			<small>Er steht im Log des Containers.</small>
		</label>
		<label>Dein Name <input name="name" required maxlength="40" autocomplete="username" value={form?.name ?? ''} /></label>
		<NeuesPasswort min={data.min} />
		{#if form?.fehler}<p class="fehler" role="alert">{form.fehler}</p>{/if}
		<button class="haupt">Konto anlegen</button>
	</form>
</main>
