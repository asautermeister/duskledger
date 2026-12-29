<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';
	import Haken from '#lib/components/Haken.svelte';
	import { groesse, MAX_BYTES } from '#lib/schnittstelle.ts';
	import type { Schreiber } from '#lib/schreiber.svelte.ts';
	import { BREITE, kodiere, leseStrich, MAX_DRUCK, pfade, schreibhoehe, trifft, vereinfache, type Punkt } from '#lib/stift.ts';

	let { schreiber, c, radieren }: { schreiber: Schreiber; c: Charakter; radieren: boolean } = $props();

	const RADIUS = 25;
	const LINIE = 100;
	let flaeche: HTMLElement;
	/** Ohne Haken schiebt der Finger die Seite, und der Handballen malt nicht mit */
	let finger = $state(false);
	let striche = $derived(schreiber.notiz.striche ?? []);
	let hoehe = $derived(schreibhoehe(striche));
	let linien = $derived(Array.from({ length: Math.ceil(hoehe / LINIE) - 1 }, (_, i) => `M0 ${(i + 1) * LINIE}h${BREITE}`).join(''));
	/** Mehr nimmt der Server nicht an, dann bliebe der ganze Charakter liegen. Etwas Luft bleibt für den Spielstand. */
	let voll = $derived(groesse(c) > MAX_BYTES * 0.95);

	/** Der Strich unter dem Stift */
	let laufend = $state.raw<Punkt[]>([]);
	/** Unter dem Radierer verschwunden, gespeichert wird beim Absetzen */
	let radiert = $state.raw<ReadonlySet<string>>(new Set());
	let zeiger: { id: number; art: string; radiert: boolean; druck: number } | undefined;

	function lies(e: PointerEvent, rand: DOMRect) {
		const mal = BREITE / rand.width;
		const im = (n: number, max: number) => Math.round(Math.max(0, Math.min(max, n)));
		return { x: im((e.clientX - rand.left) * mal, BREITE), y: im((e.clientY - rand.top) * mal, hoehe) };
	}

	function verarbeite(e: PointerEvent) {
		if (!zeiger) return;
		const rand = flaeche.getBoundingClientRect();
		// Der Stift meldet mehr Punkte, als der Bildschirm Bilder zeigt
		const alle = e.type === 'pointermove' ? (e.getCoalescedEvents?.() ?? []) : [];
		const neu = [...laufend];
		for (const einzeln of alle.length ? alle : [e]) {
			const { x, y } = lies(einzeln, rand);
			if (zeiger.radiert) {
				const weg = striche.filter((s) => !radiert.has(s) && trifft(leseStrich(s), x, y, RADIUS));
				if (weg.length) radiert = new Set([...radiert, ...weg]);
				continue;
			}
			// Maus und Finger kennen keinen Druck. Beim Stift geglättet, sonst wird die Linie knotig.
			const druck = zeiger.art === 'pen' ? einzeln.pressure : 0.5;
			zeiger.druck = zeiger.druck < 0 ? druck : zeiger.druck * 0.7 + druck * 0.3;
			const letzter = neu.at(-1);
			if (letzter?.[0] !== x || letzter[1] !== y) neu.push([x, y, Math.round(zeiger.druck * MAX_DRUCK)]);
		}
		if (!zeiger.radiert) laufend = neu;
	}

	function beginne(e: PointerEvent) {
		// 5: der Radierer am Stiftende, andere Knöpfe öffnen etwa ein Menü
		if (zeiger || (e.button > 0 && e.button !== 5)) return;
		if (e.pointerType === 'touch' && !finger) return;
		// 32: das Radierende mancher Stifte
		const weg = radieren || (e.buttons & 32) > 0;
		if (voll && !weg) return;
		zeiger = { id: e.pointerId, art: e.pointerType, radiert: weg, druck: -1 };
		flaeche.setPointerCapture(e.pointerId);
		verarbeite(e);
	}

	function bewege(e: PointerEvent) {
		if (e.pointerId === zeiger?.id) verarbeite(e);
	}

	function ende(e: PointerEvent) {
		if (e.pointerId !== zeiger?.id) return;
		// Bricht das System einen Stiftstrich ab, bleibt stehen, was schon da ist. Beim Finger war es eine Geste.
		const gilt = e.type === 'pointerup' || zeiger.art === 'pen';
		zeiger = undefined;
		if (gilt && radiert.size) schreiber.zeichne([], [...radiert]);
		if (gilt && laufend.length) schreiber.zeichne([kodiere(vereinfache(laufend))], []);
		radiert = new Set();
		laufend = [];
	}

	/**
	 * Der Finger soll die Seite schieben, der Stift nicht. `touch-action` unterscheidet beide nicht, deshalb hier.
	 * Das hält auch „Kritzeln“ davon ab, schnelle Striche für sich zu nehmen. Svelte meldet diese Ereignisse passiv an.
	 */
	function haltFest(knoten: HTMLElement) {
		const halt = (e: TouchEvent) => {
			const stift = [...e.changedTouches].some((t) => (t as Touch & { touchType?: string }).touchType === 'stylus');
			if ((stift || zeiger) && e.cancelable) e.preventDefault();
		};
		knoten.addEventListener('touchstart', halt, { passive: false });
		knoten.addEventListener('touchmove', halt, { passive: false });
		return () => {
			knoten.removeEventListener('touchstart', halt);
			knoten.removeEventListener('touchmove', halt);
		};
	}
</script>

<Haken label="Auch mit dem Finger zeichnen" bind:checked={finger} />
{#if voll}
	<p class="fehler">Der Speicher für diesen Charakter ist voll (2 MB). Sichere ihn als Datei und lösche dann alte Notizen.</p>
{/if}
<!-- Zum Schreiben mit der Tastatur gibt es „Text“ -->
<div
	class={['flaeche', { finger }]}
	role="img"
	aria-label="Schreibfläche für den Stift"
	bind:this={flaeche}
	onpointerdown={beginne}
	onpointermove={bewege}
	onpointerup={ende}
	onpointercancel={ende}
	{@attach haltFest}
>
	<svg viewBox="0 0 {BREITE} {hoehe}" aria-hidden="true">
		<path class="linien" d={linien} />
		{#each new Set(striche) as s (s)}
			{#if !radiert.has(s)}
				{#each leseStrich(s).pfade as p, i (i)}<path d={p.d} stroke-width={p.breite} />{/each}
			{/if}
		{/each}
	</svg>
	<!-- Eigene Ebene, damit beim Schreiben nicht die ganze Seite neu gezeichnet wird -->
	<svg class="laufend" viewBox="0 0 {BREITE} {hoehe}" aria-hidden="true">
		{#each pfade(laufend) as p, i (i)}<path d={p.d} stroke-width={p.breite} />{/each}
	</svg>
</div>

<style>
	p {
		margin: 0;
	}
	.flaeche {
		position: relative;
		overflow: hidden;
		background: var(--mitternacht);
		border: 1px solid var(--gedaempft);
		border-radius: 0.5rem;
		cursor: crosshair;
		touch-action: pan-y pinch-zoom;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.finger {
		touch-action: none;
	}
	svg {
		display: block;
		width: 100%;
		fill: none;
		stroke: var(--pergament);
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
	}
	.laufend {
		position: absolute;
		inset: 0;
		will-change: transform;
	}
	.linien {
		stroke: var(--gedaempft);
		stroke-width: 2;
		opacity: 0.2;
	}
</style>
