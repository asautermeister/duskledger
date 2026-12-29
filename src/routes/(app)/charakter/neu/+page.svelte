<script lang="ts">
	import { leererCharakter } from '#lib/bearbeiten.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Maske from '#lib/components/maske/Maske.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';

	const speichere = async (c: Charakter) => ({ ziel: `/charakter/${await geraet.lege(c)}` });
</script>

<svelte:head><title>Neuer Charakter – Duskledger</title></svelte:head>

<h1>Neuer Charakter</h1>
<p class="leise">Nötig sind Name, Klasse und die maximalen TP unter „Kampf“. Alles andere geht auch später.</p>
<Maske c={leererCharakter()} zurueck="/" {speichere} />
