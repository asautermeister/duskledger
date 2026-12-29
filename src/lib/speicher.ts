import type { Ablage } from './abgleicher.ts';
import type { Eintrag } from './abgleich.ts';
import type { ROLLEN } from './rollen.ts';

/** IndexedDB des Browsers. Einträge heißen „Konto/Charakter“, so bleiben Konten im selben Browser getrennt. */
export type Konto = { id: number; name: string; rolle: keyof typeof ROLLEN; /** Der Server kann Fotos lesen */ foto?: boolean };

const EINTRAEGE = 'eintraege';
const ALLGEMEIN = 'allgemein';

let verbindung: Promise<IDBDatabase> | undefined;
function oeffne() {
	return (verbindung ??= new Promise<IDBDatabase>((ok, fehler) => {
		const anfrage = indexedDB.open('duskledger', 1);
		anfrage.onupgradeneeded = () => {
			anfrage.result.createObjectStore(EINTRAEGE);
			anfrage.result.createObjectStore(ALLGEMEIN);
		};
		anfrage.onsuccess = () => {
			const db = anfrage.result;
			// iOS trennt die Verbindung manchmal im Hintergrund, eine neue Version der App braucht sie frei
			db.onclose = () => (verbindung = undefined);
			db.onversionchange = () => {
				db.close();
				verbindung = undefined;
			};
			ok(db);
		};
		anfrage.onerror = () => {
			verbindung = undefined;
			fehler(anfrage.error);
		};
	}));
}

/** Führt `tu` in einer Transaktion aus. Fertig ist sie erst, wenn alles geschrieben ist. */
async function transaktion<T>(name: string, art: IDBTransactionMode, tu: (s: IDBObjectStore, setze: (t: T) => void) => void): Promise<T> {
	const db = await oeffne();
	return new Promise<T>((ok, fehler) => {
		const t = db.transaction(name, art);
		let ergebnis: T;
		t.oncomplete = () => ok(ergebnis);
		t.onabort = () => fehler(t.error ?? new Error('Speichern abgebrochen'));
		tu(t.objectStore(name), (e) => (ergebnis = e));
	});
}

const bereich = (konto: number) => IDBKeyRange.bound(`${konto}/`, `${konto}/\uffff`);

export const ablage = (konto: number): Ablage => ({
	alle: () =>
		transaktion(EINTRAEGE, 'readonly', (s, setze) => {
			const karte = new Map<string, Eintrag>();
			setze(karte);
			const cursor = s.openCursor(bereich(konto));
			cursor.onsuccess = () => {
				const c = cursor.result;
				if (!c) return;
				karte.set(String(c.key).slice(`${konto}/`.length), c.value);
				c.continue();
			};
		}),
	aendere: (id, tu) =>
		transaktion(EINTRAEGE, 'readwrite', (s, setze) => {
			const schluessel = `${konto}/${id}`;
			const lesen = s.get(schluessel);
			lesen.onsuccess = () => {
				const alt = lesen.result as Eintrag | undefined;
				const neu = tu(alt);
				setze(neu);
				if (neu === alt) return;
				if (neu) s.put(neu, schluessel);
				else s.delete(schluessel);
			};
		})
});

export const loescheEintraege = (konto: number) => transaktion<void>(EINTRAEGE, 'readwrite', (s) => void s.delete(bereich(konto)));

/** Zuletzt angemeldetes Konto, dessen Charaktere auch offline zu sehen sind */
export const leseKonto = () =>
	transaktion<Konto | undefined>(ALLGEMEIN, 'readonly', (s, setze) => {
		const lesen = s.get('konto');
		lesen.onsuccess = () => setze(lesen.result);
	});
export const setzeKonto = (konto: Konto | undefined) =>
	transaktion<void>(ALLGEMEIN, 'readwrite', (s) => void (konto ? s.put(konto, 'konto') : s.delete('konto')));
