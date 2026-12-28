<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';

	let { c, groesse = 56 }: { c: Charakter; groesse?: number } = $props();
</script>

{#if c.portrait}
	<img src={c.portrait} alt="" width={groesse} height={groesse} />
{:else}
	<span style:width="{groesse}px" style:height="{groesse}px" style:font-size="{groesse * 0.45}px" aria-hidden="true">{[...c.name][0]}</span>
{/if}

<style>
	img,
	span {
		flex: none;
		border-radius: 0.6rem;
		object-fit: cover;
	}
	span {
		display: grid;
		place-items: center;
		font-family: var(--schrift-titel);
		color: var(--gold);
		background: var(--mitternacht);
	}
</style>
