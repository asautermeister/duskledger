import { goto } from '$app/navigation';
import { istOffen, mitNotizKennungen, neuerEintrag, type Eintrag } from './abgleich.ts';
import { Abgemeldet, gleicheAlleAb, NichtErreichbar, type Ablage, type Ergebnis, type Frage } from './abgleicher.ts';
import type { Charakter } from './charakter.ts';
import { KONTO_KOPF } from './schnittstelle.ts';
import { ablage, leseKonto, loescheEintraege, setzeKonto, type Konto } from './speicher.ts';

/**
 * Charaktere auf diesem Gerät. Jede Eingabe wirkt sofort hier, der Server bekommt sie im Hintergrund.
 */
export type Lage = 'gespeichert' | 'uebertraegt' | 'offline' | 'abgemeldet' | 'abgelehnt';
export type Meldung = { text: string; einzelheiten?: string[] };

/** Nur ein Tab gleicht ab, sonst überholen sich Anfragen zum selben Charakter */
const SPERRE = 'duskledger-abgleich';
/** Zwischen den Tabs desselben Browsers */
type Nachricht = 'geaendert' | 'abgemeldet';

async function anfrage(methode: string, pfad: string, konto?: Konto, daten?: unknown) {
	try {
		const a = await fetch(pfad, {
			method: methode,
			headers: { ...(konto && { [KONTO_KOPF]: String(konto.id) }), ...(daten !== undefined && { 'Content-Type': 'application/json' }) },
			body: daten === undefined ? undefined : JSON.stringify(daten),
			signal: AbortSignal.timeout(20_000)
		});
		// Kein JSON heißt: Geantwortet hat nicht die App, sondern ein Proxy oder die Anmeldeseite eines WLANs
		return { status: a.status, daten: (await a.json()) as unknown };
	} catch (e) {
		throw new NichtErreichbar('Keine Antwort', { cause: e });
	}
}

class Geraet {
	bereit = $state(false);
	konto = $state.raw<Konto>();
	#eintraege = $state.raw(new Map<string, Eintrag>());
	lage = $state<Lage>('uebertraegt');
	meldungen = $state.raw<Meldung[]>([]);
	/** Der Browser lässt kein Speichern zu, etwa im privaten Modus oder bei vollem Speicher */
	speicherFehler = $state(false);

	charaktere = $derived(
		[...this.#eintraege]
			.flatMap(([id, e]) => (e.dokument ? [{ id, c: e.dokument }] : []))
			.sort((a, b) => a.c.name.localeCompare(b.c.name, 'de'))
	);
	offen = $derived([...this.#eintraege.values()].filter(istOffen).length);

	#kanal?: BroadcastChannel;
	#uhr?: ReturnType<typeof setTimeout>;
	#laeuft = false;
	#nochmal = false;

	#ablage(): Ablage {
		if (!this.konto) throw new Error('Kein Konto auf diesem Gerät');
		return ablage(this.konto.id);
	}

	async #lade() {
		const konto = this.konto;
		const eintraege = konto ? await ablage(konto.id).alle() : new Map<string, Eintrag>();
		if (konto?.id === this.konto?.id) this.#eintraege = eintraege;
	}

	/** Für die Seiten unter (app). Gibt eine Funktion zum Aufräumen zurück. */
	starte() {
		const wach = () => document.visibilityState === 'visible' && void this.gleicheAb();
		const takt = setInterval(wach, 30_000);
		addEventListener('online', wach);
		document.addEventListener('visibilitychange', wach);
		this.#kanal = new BroadcastChannel('duskledger');
		this.#kanal.onmessage = (e: MessageEvent<Nachricht>) => {
			if (e.data === 'abgemeldet') location.assign('/login');
			else void this.#lade();
		};
		void (async () => {
			try {
				this.konto = await leseKonto();
				await this.#lade();
				this.bereit = this.konto !== undefined;
			} catch (e) {
				console.error(e);
				this.speicherFehler = true;
				return;
			}
			await this.gleicheAb();
		})();
		return () => {
			clearInterval(takt);
			clearTimeout(this.#uhr);
			removeEventListener('online', wach);
			document.removeEventListener('visibilitychange', wach);
			this.#kanal?.close();
			this.#kanal = undefined;
		};
	}

	hole = (id: string) => this.#eintraege.get(id)?.dokument ?? undefined;

	async #schreibe(id: string, tu: (e: Eintrag | undefined) => Eintrag | undefined) {
		try {
			const neu = await this.#ablage().aendere(id, tu);
			const karte = new Map(this.#eintraege);
			if (neu) karte.set(id, neu);
			else karte.delete(id);
			this.#eintraege = karte;
		} catch (e) {
			this.speicherFehler = true;
			throw e;
		}
		this.#kanal?.postMessage('geaendert' satisfies Nachricht);
		clearTimeout(this.#uhr);
		this.#uhr = setTimeout(() => void this.gleicheAb(), 800);
	}

	async lege(c: Charakter): Promise<string> {
		const id = crypto.randomUUID();
		await this.#schreibe(id, () => neuerEintrag(mitNotizKennungen(c)));
		// Bittet den Browser, die Daten nicht von sich aus zu löschen
		void navigator.storage?.persist?.();
		return id;
	}

	/** `tu` bekommt immer den neuesten Stand, auch wenn ein anderer Tab gerade etwas geändert hat */
	aendere(id: string, tu: (c: Charakter) => Charakter) {
		return this.#schreibe(id, (e) => (e?.dokument ? { ...e, dokument: mitNotizKennungen(tu(e.dokument)) } : e));
	}

	loesche(id: string) {
		return this.#schreibe(id, (e) => e && { ...e, dokument: null });
	}

	async gleicheAb() {
		if (this.#laeuft) {
			this.#nochmal = true;
			return;
		}
		this.#laeuft = true;
		try {
			do {
				this.#nochmal = false;
				if (navigator.locks) await navigator.locks.request(SPERRE, () => this.#einmal());
				else await this.#einmal();
			} while (this.#nochmal);
		} finally {
			this.#laeuft = false;
		}
	}

	async #einmal() {
		try {
			if (this.offen) this.lage = 'uebertraegt';
			const ich = await anfrage('GET', '/api/ich');
			if (ich.status === 401) throw new Abgemeldet();
			if (ich.status !== 200) throw new NichtErreichbar(`Antwort ${ich.status}`);
			const konto = ich.daten as Konto;
			const anderes = konto.id !== this.konto?.id;
			await setzeKonto(konto);
			this.konto = konto;
			if (anderes) await this.#lade();
			this.bereit = true;

			const frage: Frage = (methode, pfad, daten) => anfrage(methode, pfad, konto, daten);
			let ergebnis: Ergebnis;
			try {
				ergebnis = await gleicheAlleAb(ablage(konto.id), frage);
			} finally {
				await this.#lade();
				this.#kanal?.postMessage('geaendert' satisfies Nachricht);
			}
			this.#melde(ergebnis);
			this.lage = ergebnis.abgelehnt.length ? 'abgelehnt' : 'gespeichert';
		} catch (e) {
			if (e instanceof Abgemeldet) {
				this.lage = 'abgemeldet';
				if (!this.konto) await goto('/login');
			} else if (e instanceof NichtErreichbar) this.lage = 'offline';
			else {
				console.error(e);
				this.speicherFehler = true;
			}
		}
	}

	#melde({ zusammengefuehrt, abgelehnt }: Ergebnis) {
		const name = (id: string) => this.hole(id)?.name ?? 'Ein Charakter';
		const kurz = (w: unknown) => (w === undefined ? 'gelöscht' : typeof w === 'string' ? w : JSON.stringify(w));
		const neu: Meldung[] = [];
		for (const { id, konflikte, wiederhergestellt } of zusammengefuehrt) {
			if (wiederhergestellt) neu.push({ text: `${name(id)} wurde auf einem Gerät gelöscht und auf einem anderen geändert. Der Charakter bleibt erhalten.` });
			if (konflikte.length) {
				neu.push({
					text: `${name(id)} wurde auf zwei Geräten an derselben Stelle geändert. Es gilt der Stand von diesem Gerät.`,
					einzelheiten: konflikte.map((k) => `${k.feld}: ${kurz(k.lokal)} (anderes Gerät: ${kurz(k.server)})`)
				});
			}
		}
		for (const { id, fehler } of abgelehnt) {
			neu.push({ text: `${name(id)} wurde vom Server abgelehnt und ist nur auf diesem Gerät gespeichert.`, einzelheiten: fehler });
		}
		// Dieselbe Ablehnung kommt bei jedem Abgleich wieder
		const schon = new Set(this.meldungen.map((m) => JSON.stringify(m)));
		const wirklichNeu = neu.filter((m) => !schon.has(JSON.stringify(m)));
		if (wirklichNeu.length) this.meldungen = [...this.meldungen, ...wirklichNeu];
	}

	schliesse(m: Meldung) {
		this.meldungen = this.meldungen.filter((x) => x !== m);
	}
}

export const geraet = new Geraet();

/** Wie viele Charaktere hat der Server noch nicht vollständig? */
export async function nichtUebertragen(): Promise<number> {
	const konto = await leseKonto();
	return konto ? [...(await ablage(konto.id).alle()).values()].filter(istOffen).length : 0;
}

/**
 * Abmelden und die Charaktere von diesem Gerät entfernen. Erst der Server, dann das Gerät, und beides ohne
 * laufenden Abgleich: Sonst holt ein anderer Tab die Daten dazwischen wieder her.
 */
export async function meldeAb() {
	const tu = async () => {
		const a = await fetch('/logout', { method: 'POST', redirect: 'manual' });
		if (a.type !== 'opaqueredirect') throw new NichtErreichbar(`Antwort ${a.status}`);
		const konto = await leseKonto();
		if (konto) await loescheEintraege(konto.id);
		await setzeKonto(undefined);
		const kanal = new BroadcastChannel('duskledger');
		kanal.postMessage('abgemeldet' satisfies Nachricht);
		kanal.close();
	};
	await (navigator.locks ? navigator.locks.request(SPERRE, tu) : tu());
	location.assign('/login');
}
