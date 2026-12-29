<script lang="ts">
	import Dialog from '#lib/components/Dialog.svelte';
	import { findeMerkmal, ladeWerk, type Werk } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	/** Name eines Merkmals. Steht es bei den Klassen des Charakters im SRD, öffnet ein Tipp den Regeltext. */
	let { name, klassen }: { name: string; klassen: string[] } = $props();

	let werk = $state.raw<Werk>();
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let m = $derived(werk && findeMerkmal(werk, klassen, name));
	let offen = $state(false);
</script>

{#if m}
	<button aria-label="{name}: Regeltext" onclick={() => (offen = true)}>{name}</button>
	<Dialog titel={m.name} bind:offen>
		<div>{#if m.stufe}<span class="leise">Ab Stufe {m.stufe}</span>{/if}<Text text={m.text} /></div>
	</Dialog>
{:else}
	{name}
{/if}

<style>
	button {
		justify-content: start;
		/* 44 px zum Tippen, ohne die Zeile höher zu machen */
		margin-block: -0.65rem;
		padding: 0;
		color: inherit;
		text-align: left;
		text-decoration: underline;
		text-decoration-color: var(--gold);
		text-underline-offset: 0.25em;
		border: 0;
	}
</style>
