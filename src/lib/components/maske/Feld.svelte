<script lang="ts">
	type Props = {
		label: string;
		/** `zahl` erlaubt auch ein Vorzeichen, `liste` trennt mit Komma */
		art?: 'text' | 'zahl' | 'lang' | 'liste';
		value: string | number | string[] | undefined;
		platzhalter?: string;
		umbenannt?: (alt: string, neu: string) => void;
	};
	let { label, art = 'text', value = $bindable(), platzhalter, umbenannt }: Props = $props();

	const zuText = (w: Props['value']) => (Array.isArray(w) ? w.join(', ') : String(w ?? ''));
	function zuWert(t: string): Props['value'] {
		if (art === 'liste') return t.split(',').map((x) => x.trim()).filter(Boolean);
		if (art !== 'zahl') return t;
		const z = t.trim().replace(/[−–]/, '-');
		// Unbrauchbares bleibt als Text stehen, die Prüfung beim Speichern nennt dann das Feld
		return z === '' ? undefined : /^[+-]?\d+$/.test(z) ? Number(z) : t;
	}

	// Während des Tippens gilt der Text, sonst verschwände etwa ein Komma am Ende sofort wieder
	let tippt = $state<string>();
	let text = $derived(tippt ?? zuText(value));
	let vorher = '';
</script>

<label>
	{label}
	{#if art === 'lang'}
		<textarea rows="3" placeholder={platzhalter} bind:value={() => text, (t) => (value = t)}></textarea>
	{:else}
		<input
			type="text"
			autocomplete="off"
			placeholder={platzhalter}
			onfocus={() => (vorher = text)}
			onblur={() => (tippt = undefined)}
			onchange={() => umbenannt?.(vorher.trim(), text.trim())}
			bind:value={() => text, (t) => ((tippt = t), (value = zuWert(t)))}
		/>
	{/if}
</label>

<style>
	label {
		align-content: end;
		min-width: 0;
	}
	textarea {
		resize: vertical;
		field-sizing: content;
		min-height: 6rem;
	}
</style>
