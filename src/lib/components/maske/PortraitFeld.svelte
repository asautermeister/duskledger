<script lang="ts">
	let { value = $bindable() }: { value: string | undefined } = $props();
	let fehler = $state('');
	const KANTE = 512;

	/** Quadratisch zuschneiden und verkleinern, denn das Bild reist bei jedem Abgleich mit */
	async function waehle(e: Event & { currentTarget: HTMLInputElement }) {
		const feld = e.currentTarget;
		const datei = feld.files?.[0];
		if (!datei) return;
		fehler = '';
		try {
			const bild = await createImageBitmap(datei);
			const seite = Math.min(bild.width, bild.height);
			const flaeche = Object.assign(document.createElement('canvas'), { width: KANTE, height: KANTE });
			// Hochformat eher oben zuschneiden, dort ist meist das Gesicht
			flaeche.getContext('2d')!.drawImage(bild, (bild.width - seite) / 2, (bild.height - seite) / 4, seite, seite, 0, 0, KANTE, KANTE);
			value = flaeche.toDataURL('image/jpeg', 0.85);
		} catch {
			fehler = 'Dieses Bild lässt sich nicht lesen. Nimm bitte ein JPEG, PNG oder WebP.';
		}
		feld.value = '';
	}
</script>

<div class="portrait">
	{#if value}<img src={value} alt="Porträt" width="72" height="72" />{/if}
	<label>Porträt <input type="file" accept="image/*" onchange={waehle} /></label>
	{#if value}<button type="button" onclick={() => (value = undefined)}>Entfernen</button>{/if}
</div>
{#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}

<style>
	.portrait {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.75rem;
	}
	label {
		flex: 1 1 12rem;
		min-width: 0;
	}
	img {
		object-fit: cover;
		border-radius: 50%;
	}
</style>
