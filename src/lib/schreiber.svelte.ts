import { geraet } from './geraet.svelte.ts';
import { heute, istLeer, loescheNotiz, schreibeNotiz, type Notiz, type NotizTeil } from './notizen.ts';
import { wendeAn, type Strichaenderung } from './stift.ts';

/** So lange nach dem letzten Zeichen wird gespeichert */
const PAUSE = 400;
/** Nach einem Strich länger, sonst wird nach jedem Wort der ganze Charakter übertragen */
const PAUSE_STIFT = 1200;
const MAX_SCHRITTE = 50;

const leer = (): Notiz => ({ titel: '', text: '', datum: heute() });

/** Die gerade geöffnete Notiz. Speichert laufend, denn am Tisch denkt niemand an einen Knopf. */
export class Schreiber {
	readonly #charakter: string;
	/** undefined heißt: neue Notiz, noch ohne Inhalt */
	id = $state<string>();
	#entwurf = $state.raw<Notiz>(leer());
	#offen: NotizTeil = {};
	#striche: Strichaenderung = new Map();
	/** Zum Zurücknehmen, je Schritt das Gegenteil von dem, was geschah */
	#schritte = $state.raw<Strichaenderung[]>([]);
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
		this.#plane(PAUSE);
	}

	/** Striche hinzufügen und wegnehmen */
	zeichne(dazu: string[], weg: string[]) {
		const schritt = (neu: string[], alt: string[]) => new Map([...neu.map((s) => [s, true] as const), ...alt.map((s) => [s, false] as const)]);
		this.#wende(schritt(dazu, weg));
		this.#schritte = [...this.#schritte, schritt(weg, dazu)].slice(-MAX_SCHRITTE);
	}

	get kannZurueck() {
		return this.#schritte.length > 0;
	}

	nimmZurueck() {
		const letzter = this.#schritte.at(-1);
		if (!letzter) return;
		this.#schritte = this.#schritte.slice(0, -1);
		this.#wende(letzter);
	}

	#wende(aenderung: Strichaenderung) {
		this.#entwurf = { ...this.#entwurf, striche: wendeAn(this.#entwurf.striche, aenderung) };
		this.#striche = new Map([...this.#striche, ...aenderung]);
		this.#plane(PAUSE_STIFT);
	}

	#plane(pause: number) {
		if (this.id === undefined) {
			// Freigabe oder Datum allein ist noch keine Notiz
			if (istLeer(this.#entwurf)) return;
			this.id = crypto.randomUUID();
		}
		clearTimeout(this.#uhr);
		this.#uhr = setTimeout(() => void this.speichere(), pause);
	}

	/** Sofort speichern, was noch aussteht */
	async speichere() {
		clearTimeout(this.#uhr);
		const { id } = this;
		const teil = this.#offen;
		const striche = this.#striche;
		if (id === undefined || !this.#steht()) return;
		const ersatz = this.#entwurf;
		this.#offen = {};
		this.#striche = new Map();
		this.#laeuft++;
		try {
			await geraet.aendere(this.#charakter, (c) => schreibeNotiz(c, id, teil, ersatz, striche));
		} catch {
			// Die Warnung zeigt die Seite. Beim nächsten Zeichen wird es wieder versucht.
			if (this.id === id) {
				this.#offen = { ...teil, ...this.#offen };
				this.#striche = new Map([...striche, ...this.#striche]);
			}
		} finally {
			this.#laeuft--;
		}
	}

	/** Steht noch etwas aus? */
	#steht = () => Object.keys(this.#offen).length > 0 || this.#striche.size > 0;

	/** Änderungen von einem anderen Gerät übernehmen, solange hier nichts aussteht */
	folge(notizen: readonly Notiz[]) {
		if (this.id === undefined || this.#laeuft || this.#steht()) return;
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
		this.#striche = new Map();
		this.#schritte = [];
		this.#entwurf = leer();
	}
}
