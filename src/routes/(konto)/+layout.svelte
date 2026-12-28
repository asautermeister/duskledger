<script lang="ts">
	import Kopf from '#lib/components/Kopf.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

{#if data.nutzer}<Kopf rolle={data.nutzer.rolle} />{/if}

{@render children()}
