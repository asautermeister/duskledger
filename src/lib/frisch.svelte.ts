import { KONTO_KOPF } from './schnittstelle.ts';

const TAKT = 10_000;

/** Hält eine Ansicht des GM aktuell, solange sie zu sehen ist. Ohne Verbindung bleibt der letzte Stand stehen. */
export class Frisch<T> {
	wert = $state.raw() as T;
	lage = $state<'aktuell' | 'offline' | 'weg'>('aktuell');
	/** wann der gezeigte Stand zuletzt bestätigt wurde */
	seit = $state.raw(new Date());
	#laeuft = false;

	constructor(wert: T) {
		this.wert = wert;
	}

	async #hole(adresse: () => string, konto: number) {
		if (this.#laeuft || document.visibilityState !== 'visible') return;
		this.#laeuft = true;
		try {
			const a = await fetch(adresse(), { headers: { [KONTO_KOPF]: String(konto) }, signal: AbortSignal.timeout(TAKT) });
			if (a.status === 200) this.wert = (await a.json()) as T;
			else if (a.status === 401 || a.status === 404) {
				this.lage = 'weg';
				return;
			} else if (a.status !== 204) throw new Error(`Antwort ${a.status}`);
			this.lage = 'aktuell';
			this.seit = new Date();
		} catch {
			this.lage = 'offline';
		} finally {
			this.#laeuft = false;
		}
	}

	/** Gibt eine Funktion zum Aufräumen zurück */
	starte(adresse: () => string, konto: number) {
		const hole = () => void this.#hole(adresse, konto);
		const uhr = setInterval(hole, TAKT);
		addEventListener('online', hole);
		document.addEventListener('visibilitychange', hole);
		return () => {
			clearInterval(uhr);
			removeEventListener('online', hole);
			document.removeEventListener('visibilitychange', hole);
		};
	}
}
