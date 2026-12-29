<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import { ladeWerk, type Regel } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	/** Knopf zu einer einzelnen Kampfregel. `name` ist die Überschrift im SRD. */
	let { name, children }: { name: string; children: Snippet } = $props();

	let regeln = $state.raw<Regel[]>([]);
	ladeWerk().then((werk) => (regeln = werk.kampfregeln), () => {});
	let regel = $derived(regeln.find((r) => r.name === name));
	let offen = $state(false);
</script>

{#if regel}
	<button aria-label="{name}: Regeltext" onclick={() => (offen = true)}>{@render children()}</button>
	<Dialog titel={regel.name} bind:offen><div><Text text={regel.text} /></div></Dialog>
{/if}

<style>
	button {
		color: var(--gold);
	}
</style>
