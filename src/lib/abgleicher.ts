import { bestaetige, empfange, istOffen, schickeAb, type Eintrag, type Empfang, type Konflikt, type ServerStand } from './abgleich.ts';
import type { Fehler, Senden, Uebersicht } from './schnittstelle.ts';

/** Speicher eines Kontos auf dem Gerät, im Betrieb src/lib/speicher.ts */
export type Ablage = {
	alle(): Promise<Map<string, Eintrag>>;
	/** Lesen und Schreiben in einem Schritt, damit gleichzeitige Eingaben nicht verloren gehen */
	aendere(id: string, tu: (e: Eintrag | undefined) => Eintrag | undefined): Promise<Eintrag | undefined>;
};

export type Antwort = { status: number; daten: unknown };
/** Wirft NichtErreichbar, wenn keine brauchbare Antwort kommt */
export type Frage = (methode: 'GET' | 'PUT', pfad: string, daten?: Senden) => Promise<Antwort>;

export class NichtErreichbar extends Error {}
export class Abgemeldet extends Error {}

export type Ergebnis = {
	zusammengefuehrt: { id: string; konflikte: Konflikt[]; wiederhergestellt: boolean }[];
	/** Vom Server abgelehnt, diese Charaktere bleiben nur auf dem Gerät */
	abgelehnt: { id: string; fehler: string[] }[];
};

const LEER: Eintrag = { dokument: null, basis: null, rev: 0 };
const pfadZu = (id: string) => `/api/charaktere/${id}`;

/** Holt Neues vom Server und schickt Offenes hin, ein Charakter nach dem anderen. */
export async function gleicheAlleAb(ablage: Ablage, frage: Frage): Promise<Ergebnis> {
	const ergebnis: Ergebnis = { zusammengefuehrt: [], abgelehnt: [] };

	async function sende(methode: 'GET' | 'PUT', pfad: string, daten: Senden | undefined, erwartet: number[]) {
		const a = await frage(methode, pfad, daten);
		if (a.status === 401) throw new Abgemeldet();
		if (!erwartet.includes(a.status)) throw new NichtErreichbar(`Antwort ${a.status}`);
		return a;
	}

	async function nimm(id: string, stand: ServerStand) {
		let empfang: Empfang | undefined;
		const neu = await ablage.aendere(id, (e) => (empfang = empfange(e ?? LEER, stand)).eintrag);
		const { konflikte, wiederhergestellt } = empfang!;
		if (konflikte.length || wiederhergestellt) ergebnis.zusammengefuehrt.push({ id, konflikte, wiederhergestellt });
		return neu!;
	}

	const uebersicht = (await sende('GET', '/api/charaktere', undefined, [200])).daten as Uebersicht;
	const aufServer = new Map(uebersicht.map((u) => [u.id, u.rev]));
	const lokal = await ablage.alle();

	for (const id of new Set([...lokal.keys(), ...aufServer.keys()])) {
		let e = lokal.get(id) ?? LEER;
		if ((aufServer.get(id) ?? 0) !== e.rev) {
			const a = await sende('GET', pfadZu(id), undefined, [200, 404]);
			e = await nimm(id, a.status === 404 ? { dokument: null, rev: 0 } : (a.daten as ServerStand));
		}

		// Mehr als ein paar Runden braucht es nur, wenn ein anderes Gerät ständig speichert. Dann beim nächsten Mal.
		for (let runde = 0; runde < 5; runde++) {
			const vorher = await ablage.aendere(id, (x) => (x && istOffen(x) ? schickeAb(x) : x));
			if (!vorher || !istOffen(vorher)) break;
			const a = await sende('PUT', pfadZu(id), { rev: vorher.rev, dokument: vorher.dokument }, [200, 400, 404, 409, 413]);
			if (a.status === 200) {
				await ablage.aendere(id, (x) => x && bestaetige(x, (a.daten as { rev: number }).rev));
			} else if (a.status === 409) {
				await nimm(id, a.daten as ServerStand);
			} else {
				ergebnis.abgelehnt.push({ id, fehler: (a.daten as Fehler).fehler });
				break;
			}
		}
		// Hier angelegt und wieder gelöscht, bevor der Server davon wusste
		await ablage.aendere(id, (x) => (x && !x.dokument && x.rev === 0 && x.unterwegs === undefined ? undefined : x));
	}
	return ergebnis;
}
