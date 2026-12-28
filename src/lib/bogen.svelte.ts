import { gleich } from './abgleich.ts';
import type { Charakter } from './charakter.ts';
import { geraet } from './geraet.svelte.ts';
import { nimmZurueck, type Ergebnis } from './spielstand.ts';

type Schritt = { text: string; vorher: Charakter; danach: Charakter };
const MAX_SCHRITTE = 30;

/** Ein geöffneter Charakterbogen: führt Aktionen aus und merkt sich, was sich zurücknehmen lässt */
export class Bogen {
	readonly id: string;
	#schritte = $state.raw<Schritt[]>([]);
	/** was zuletzt passiert ist und was der Spieler jetzt wissen oder würfeln muss */
	meldung = $state.raw<{ text: string; hinweise: string[] }>();

	constructor(id: string) {
		this.id = id;
	}

	/** Nur solange der Spielstand noch so ist wie nach dem Schritt. Sonst ginge verloren, was ein anderes Gerät geändert hat. */
	get kannZurueck() {
		const letzter = this.#schritte.at(-1);
		return letzter && gleich(geraet.hole(this.id)?.stand, letzter.danach.stand) ? letzter.text : undefined;
	}

	/** `immer`: auch dann melden, wenn sich der Spielstand nicht ändert, etwa bei einem Zaubertrick */
	async tue(text: string, aktion: (c: Charakter) => Ergebnis | Charakter, immer = false) {
		let schritt: Schritt | undefined;
		let hinweise: string[] = [];
		await geraet.aendere(this.id, (vorher) => {
			const e = aktion(vorher);
			const danach = 'charakter' in e ? e.charakter : e;
			hinweise = 'charakter' in e ? e.hinweise : [];
			if (danach !== vorher) schritt = { text, vorher, danach };
			return danach;
		});
		if (schritt) this.#schritte = [...this.#schritte, schritt].slice(-MAX_SCHRITTE);
		if (schritt || immer || hinweise.length) this.meldung = { text: schritt || immer ? text : 'Nichts geändert', hinweise };
	}

	async nimmZurueck() {
		const letzter = this.#schritte.at(-1);
		if (!letzter) return;
		let geklappt = false;
		await geraet.aendere(this.id, (jetzt) => {
			geklappt = gleich(jetzt.stand, letzter.danach.stand);
			return geklappt ? nimmZurueck(jetzt, letzter.vorher) : jetzt;
		});
		if (geklappt) this.#schritte = this.#schritte.filter((s) => s !== letzter);
		this.meldung = {
			text: geklappt ? `Zurückgenommen: ${letzter.text}` : 'Der Spielstand wurde inzwischen woanders geändert.',
			hinweise: []
		};
	}
}
