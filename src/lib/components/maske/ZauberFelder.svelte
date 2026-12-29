<script lang="ts">
	import { ATTRIBUTE } from '#lib/charakter.ts';
	import Haken from '#lib/components/Haken.svelte';
	import type { Zauber } from '#lib/spielstand.ts';
	import Auswahl from './Auswahl.svelte';
	import Feld from './Feld.svelte';

	/** `z` ist ein $state-Objekt, die Felder ändern es direkt */
	let { z = $bindable(), ressourcen }: { z: Zauber; ressourcen: readonly (readonly [string, string])[] } = $props();

	const attribute = ATTRIBUTE.map((a) => [a, a] as const);
	const grade = Array.from({ length: 10 }, (_, i) => [i, i ? `Grad ${i}` : 'Zaubertrick'] as const);
</script>

<div class="breit"><Feld label="Name" bind:value={z.name} /></div>
<Auswahl label="Grad" bind:value={z.grad} optionen={grade} />
<Feld label="Zeit" platzhalter="1 Aktion" bind:value={z.zeit} />
<Feld label="Reichweite" bind:value={z.reichweite} />
<Auswahl label="Rettungswurf" bind:value={z.rettung} leer="keiner" optionen={attribute} />
<Feld label="Schaden" platzhalter="3W6" bind:value={z.schaden} />
<Auswahl label="Kostet statt Zauberplatz" bind:value={z.kostet} leer="nichts" optionen={ressourcen} />
<Feld label="Quelle" bind:value={z.quelle} />
<Haken label="Konzentration" bind:checked={z.konzentration} />
<Haken label="Ritual" bind:checked={z.ritual} />
<div class="breit"><Feld label="Kurz beschrieben" art="lang" bind:value={z.kurz} /></div>
