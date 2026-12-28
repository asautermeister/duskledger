<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	/** Passwortfeld zum Aufdecken, übrige Attribute gehen ans <input> */
	let props: Omit<HTMLInputAttributes, 'type'> = $props();
	let sichtbar = $state(false);
</script>

<span>
	<input {...props} type={sichtbar ? 'text' : 'password'} required spellcheck="false" autocapitalize="off" />
	<button type="button" aria-label={sichtbar ? 'Passwort verbergen' : 'Passwort anzeigen'} onclick={() => (sichtbar = !sichtbar)}>
		{sichtbar ? 'Verbergen' : 'Anzeigen'}
	</button>
</span>

<style>
	span {
		display: flex;
		gap: 0.5rem;
	}
	input {
		flex: 1;
		min-width: 0;
	}
	button {
		padding-inline: 0.75rem;
		font-weight: 400;
	}
</style>
