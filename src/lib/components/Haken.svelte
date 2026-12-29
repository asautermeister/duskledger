<script lang="ts">
	let { label, checked = $bindable() }: { label: string; checked: boolean | undefined } = $props();
</script>

<label><input type="checkbox" bind:checked={() => checked ?? false, (an) => (checked = an)} /> {label}</label>

<style>
	label {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 44px;
		font-weight: 400;
	}
	input {
		flex: none;
		width: 1.5rem;
		min-height: 1.5rem;
		accent-color: var(--gold);
	}
</style>
