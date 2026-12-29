import { geraet } from './geraet.svelte.ts';
import { heute, istLeer, loescheNotiz, schreibeNotiz, type Notiz, type NotizTeil } from './notizen.ts';

/** So lange nach dem letzten Zeichen wird gespeichert */
const PAUSE = 400;

const leer = (): Notiz => ({ titel: '', text: '', datum: heute() });

/** Die gerade geöffnete Notiz. Speichert laufend, denn am Tisch denkt niemand an einen Knopf. */
export class Schreiber {
	readonly #charakter: string;
	/** undefined heißt: neue Notiz, noch ohne Inhalt */
	id = $state<string>();
	#entwurf = $state.raw<Notiz>(leer());
	#offen: NotizTeil = {};
	/** Speichert gerade, der Stand am Gerät ist also noch der alte */
	#laeuft = 0;
	#uhr?: ReturnType<typeof setTimeout>;

	constructor(charakter: string) {
		this.#charakter = charakter;
	}

	get notiz() {
		return this.#entwurf;
	}

	aendere(teil: NotizTeil) {
		this.#entwurf = { ...this.#entwurf, ...teil };
		this.#offen = { ...this.#offen, ...teil };
		if (this.id === undefined) {
			// Freigabe oder Datum allein ist noch keine Notiz
			if (istLeer(this.#entwurf)) return;
			this.id = crypto.randomUUID();
		}
		clearTimeout(this.#uhr);
		this.#uhr = setTimeout(() => void this.speichere(), PAUSE);
	}

	/** Sofort speichern, was noch aussteht */
	async speichere() {
		clearTimeout(this.#uhr);
		const { id } = this;
		const teil = this.#offen;
		if (id === undefined || !Object.keys(teil).length) return;
		const ersatz = this.#entwurf;
		this.#offen = {};
		this.#laeuft++;
		try {
			await geraet.aendere(this.#charakter, (c) => schreibeNotiz(c, id, teil, ersatz));
		} catch {
			// Die Warnung zeigt die Seite. Beim nächsten Zeichen wird es wieder versucht.
			if (this.id === id) this.#offen = { ...teil, ...this.#offen };
		} finally {
			this.#laeuft--;
		}
	}

	/** Änderungen von einem anderen Gerät übernehmen, solange hier nichts aussteht */
	folge(notizen: readonly Notiz[]) {
		if (this.id === undefined || this.#laeuft || Object.keys(this.#offen).length) return;
		const n = notizen.find((x) => x.id === this.id);
		if (n) this.#entwurf = n;
	}

	async oeffne(n: Notiz) {
		await this.schliesse();
		this.id = n.id;
		this.#entwurf = n;
	}

	/** Danach steht wieder eine leere neue Notiz da. Was leer geräumt wurde, verschwindet. */
	async schliesse() {
		const { id } = this;
		const geleert = istLeer(this.#entwurf);
		await this.speichere();
		if (id !== undefined && geleert) await geraet.aendere(this.#charakter, (c) => loescheNotiz(c, id));
		this.#raeumeAuf();
	}

	async loesche() {
		clearTimeout(this.#uhr);
		const { id } = this;
		this.#raeumeAuf();
		if (id !== undefined) await geraet.aendere(this.#charakter, (c) => loescheNotiz(c, id));
	}

	#raeumeAuf() {
		this.id = undefined;
		this.#offen = {};
		this.#entwurf = leer();
	}
}
