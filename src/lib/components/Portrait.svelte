<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';

	let { c, groesse = 56, rund = false }: { c: Pick<Charakter, 'name' | 'portrait'>; groesse?: number; rund?: boolean } = $props();
</script>

{#if c.portrait}
	<img class={{ rund }} src={c.portrait} alt="" width={groesse} height={groesse} />
{:else}
	<span class={{ rund }} style:width="{groesse}px" style:height="{groesse}px" style:font-size="{groesse * 0.45}px" aria-hidden="true">{[...c.name][0]}</span>
{/if}

<style>
	img,
	span {
		flex: none;
		border-radius: 0.6rem;
		object-fit: cover;
	}
	.rund {
		border: 2px solid var(--gold);
		border-radius: 50%;
	}
	span {
		display: grid;
		place-items: center;
		font-family: var(--schrift-titel);
		color: var(--gold);
		background: var(--mitternacht);
	}
</style>
