<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Haken from '#lib/components/Haken.svelte';
	import { leseErschoepfung, leseStand, setzeErschoepfung, setzeZustand, ZUSTAENDE } from '#lib/spielstand.ts';

	let { bogen, c, offen = $bindable() }: { bogen: Bogen; c: Charakter; offen: boolean } = $props();
	let eigener = $state('');
	let jetzt = $derived(leseStand(c).zustaende);
	let stufe = $derived(leseErschoepfung(c));
	let alle = $derived([...ZUSTAENDE, ...jetzt.filter((z) => !(ZUSTAENDE as readonly string[]).includes(z) && !/^erschöpf/i.test(z))]);

	const setze = (z: string, an: boolean) => bogen.tue(an ? `Zustand ${z}` : `Zustand ${z} beendet`, (c) => setzeZustand(c, z, an));
	const erschoepfe = (n: number) => bogen.tue(n ? `Erschöpfung Stufe ${n}` : 'Erschöpfung beendet', (c) => setzeErschoepfung(c, n));
</script>

<Dialog titel="Zustände" bind:offen>
	<div class="liste">
		{#each alle as z (z)}<Haken label={z} bind:checked={() => jetzt.includes(z), (an) => void setze(z, an ?? false)} />{/each}
	</div>
	<div class="stufe">
		<span>Erschöpfung</span>
		<button aria-label="Erschöpfung eine Stufe weniger" disabled={stufe === 0} onclick={() => erschoepfe(stufe - 1)}>−</button>
		<output>{stufe}</output>
		<button aria-label="Erschöpfung eine Stufe mehr" disabled={stufe === 6} onclick={() => erschoepfe(stufe + 1)}>+</button>
	</div>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			void setze(eigener, true);
			eigener = '';
		}}
	>
		<label>Eigener Zustand <input type="text" autocomplete="off" maxlength="60" bind:value={eigener} /></label>
		<button disabled={!eigener.trim()}>Hinzufügen</button>
	</form>
</Dialog>

<style>
	.liste {
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 0.75rem;
	}
	.stufe {
		display: grid;
		grid-template-columns: 1fr 44px 2rem 44px;
		align-items: center;
		gap: 0.5rem;
	}
	.stufe button {
		padding: 0;
		font-size: 1.4rem;
	}
	output {
		font-size: 1.25rem;
		font-weight: 600;
		text-align: center;
	}
	form {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: end;
		gap: 0.5rem;
	}
</style>
