<script lang="ts">
	import { meldeAb, nichtUebertragen } from '#lib/geraet.svelte.ts';

	let offen = $state(0);
	let fehler = $state(false);

	async function pruefe(e: SubmitEvent) {
		e.preventDefault();
		// Klappt der Speicher nicht, liegt dort auch nichts: trotzdem abmelden
		offen = await nichtUebertragen().catch(() => 0);
		if (!offen) await ab();
	}
	async function ab() {
		fehler = false;
		await meldeAb().catch((e) => {
			console.error(e);
			fehler = true;
		});
	}
</script>

<form method="POST" action="/logout" onsubmit={pruefe} class="stapel">
	{#if offen}
		<p class="fehler" role="alert">
			{offen === 1 ? 'Ein Charakter hat' : `${offen} Charaktere haben`} Änderungen, die noch nicht auf dem Server sind. Beim Abmelden gehen sie verloren.
		</p>
		<div class="knoepfe">
			<button type="button" class="haupt" onclick={() => (offen = 0)}>Angemeldet bleiben</button>
			<button type="button" onclick={ab}>Trotzdem abmelden</button>
		</div>
	{:else}
		<p class="leise">Beim Abmelden werden die Charaktere von diesem Gerät entfernt. Auf dem Server bleiben sie.</p>
		<div><button>Abmelden</button></div>
	{/if}
	{#if fehler}<p class="fehler" role="alert">Abmelden hat nicht geklappt. Ist der Server erreichbar?</p>{/if}
</form>
