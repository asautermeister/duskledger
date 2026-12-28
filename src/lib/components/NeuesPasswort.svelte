<script lang="ts">
	import Passwortfeld from './Passwortfeld.svelte';

	let { min }: { min: number } = $props();
</script>

<label>
	Neues Passwort
	<Passwortfeld name="passwort" minlength={min} autocomplete="new-password" />
	<small>Mindestens {min} Zeichen</small>
</label>
<label>
	Passwort wiederholen
	<Passwortfeld name="wiederholt" minlength={min} autocomplete="new-password" />
</label>
