<script lang="ts" generics="T extends string | number">
	/** Ohne `leer` muss etwas gewählt sein */
	let { label, value = $bindable(), optionen, leer }: { label: string; value: T | undefined; optionen: readonly (readonly [T, string])[]; leer?: string } = $props();
</script>

<label>
	{label}
	<select bind:value={() => value ?? '', (w) => (value = w === '' ? undefined : (w as T))}>
		{#if leer !== undefined}<option value="">{leer}</option>{/if}
		{#each optionen as [wert, text] (wert)}<option value={wert}>{text}</option>{/each}
		{#if value !== undefined && !optionen.some(([w]) => w === value)}<option {value}>{value} (fehlt)</option>{/if}
	</select>
</label>

<style>
	label {
		align-content: end;
		min-width: 0;
	}
</style>
