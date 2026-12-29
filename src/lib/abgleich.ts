import type { Charakter } from './charakter.ts';

/**
 * Abgleich zwischen Gerät und Server, siehe „Offline und Abgleich“ in KONZEPT.md. Reine Funktionen ohne Netz
 * und Speicher.
 *
 * Grundregel: Was nur eine Seite geändert hat, gilt. Haben beide dasselbe Feld geändert, gewinnt dieses Gerät.
 * Bearbeiten geht vor Löschen, denn ein wieder aufgetauchter Eintrag ist lästig, ein verlorener ist weg.
 */

export type Konflikt = {
	/** Feld in Worten, z. B. „stand, tp“ */
	feld: string;
	/** undefined heißt: dort gelöscht */
	lokal: unknown;
	server: unknown;
};

type Objekt = Record<string, unknown>;
const istObjekt = (w: unknown): w is Objekt => typeof w === 'object' && w !== null && !Array.isArray(w);

/** Gleicher Inhalt. Die Reihenfolge der Felder zählt nicht, und undefined ist dasselbe wie „fehlt“. */
export function gleich(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((w, i) => gleich(w, b[i]));
	if (!istObjekt(a) || !istObjekt(b)) return false;
	return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => gleich(a[k], b[k]));
}

const nachName = (e: unknown) => (e as { name: string }).name;
const nachWert = (e: unknown) => e as string;
/**
 * Listen, deren Einträge einzeln zusammengeführt werden, mit dem Merkmal, an dem ein Eintrag wiederzuerkennen ist.
 * Alle anderen Listen (klassen) gelten als ein Feld.
 */
const EINTRAEGE: Record<string, (e: unknown) => string> = {
	// Ohne Kennung zählt der Inhalt: Eine Änderung ist dann Löschen und Neuanlegen, verloren geht nichts
	notizen: (e) => (e as { id?: string }).id ?? `ohne Kennung: ${JSON.stringify(e)}`,
	angriffe: nachName,
	trefferZusatz: nachName,
	ressourcen: nachName,
	liste: nachName,
	merkmale: nachName,
	ausruestung: nachName,
	sprachen: nachWert,
	uebung: nachWert,
	rettungswuerfe: nachWert,
	zustaende: nachWert,
	striche: nachWert,
	vorteil: nachWert
};
/** Zahlen je Zaubergrad, Fehlendes ist 0 */
const JE_GRAD = ['plaetze', 'plaetzeVerbraucht'];
/** Erfolge und Fehlschläge gehören zusammen, gemischt ergäben sie einen Stand, den es nie gab */
const UNTEILBAR = ['todeswuerfe'];

/** Einträge nach Merkmal. Gibt es eines mehrfach (zwei „Dolch“), zählt die Reihenfolge mit. */
function nachMerkmal(liste: unknown[], merkmal: (e: unknown) => string) {
	const karte = new Map<string, unknown>();
	const anzahl = new Map<string, number>();
	for (const e of liste) {
		const m = merkmal(e);
		const n = (anzahl.get(m) ?? 0) + 1;
		anzahl.set(m, n);
		karte.set(JSON.stringify([m, n]), e);
	}
	return karte;
}

/** Reihenfolge der einen Liste, Zusätzliches aus der anderen hinter seinem dortigen Vorgänger */
function ordne(fuehrend: string[], andere: string[]): string[] {
	const folge = [...fuehrend];
	const drin = new Set(folge);
	andere.forEach((k, i) => {
		if (drin.has(k)) return;
		folge.splice(i === 0 ? 0 : folge.indexOf(andere[i - 1]) + 1, 0, k);
		drin.add(k);
	});
	return folge;
}

export function fuehreZusammen(basis: Charakter | null, lokal: Charakter, server: Charakter) {
	const konflikte: Konflikt[] = [];

	function werte(b: unknown, l: unknown, s: unknown, pfad: string[]): unknown {
		if (gleich(l, s) || gleich(b, s)) return l;
		if (gleich(b, l)) return s;

		const feld = pfad.at(-1) ?? '';
		if (istObjekt(l) && istObjekt(s) && !UNTEILBAR.includes(feld)) return objekte(istObjekt(b) ? b : {}, l, s, pfad);
		if (Array.isArray(l) && Array.isArray(s)) {
			const alt = Array.isArray(b) ? b : [];
			if (Object.hasOwn(EINTRAEGE, feld)) return eintraege(alt, l, s, pfad, EINTRAEGE[feld]);
			if (JE_GRAD.includes(feld)) return jeGrad(alt, l, s, pfad);
		}
		konflikte.push({ feld: pfad.join(', '), lokal: l, server: s });
		// Im Zweifel privat
		return feld === 'fuerGm' ? false : l;
	}

	function objekte(b: Objekt, l: Objekt, s: Objekt, pfad: string[]): Objekt {
		const felder = new Set([...Object.keys(l), ...Object.keys(s)]);
		return Object.fromEntries([...felder].map((k) => [k, werte(b[k], l[k], s[k], [...pfad, k])]).filter(([, w]) => w !== undefined));
	}

	function jeGrad(b: number[], l: number[], s: number[], pfad: string[]): number[] {
		const laenge = l.length === b.length ? s.length : l.length;
		return Array.from({ length: laenge }, (_, i) => werte(b[i] ?? 0, l[i] ?? 0, s[i] ?? 0, [...pfad, `Grad ${i + 1}`]) as number);
	}

	function eintraege(b: unknown[], l: unknown[], s: unknown[], pfad: string[], merkmal: (e: unknown) => string): unknown[] {
		const [kb, kl, ks] = [b, l, s].map((x) => nachMerkmal(x, merkmal));
		const [fb, fl, fs] = [kb, kl, ks].map((k) => [...k.keys()]);
		// Hat dieses Gerät nichts umsortiert, gilt die Reihenfolge des Servers
		const lokalSortiert = !gleich(
			fl.filter((k) => kb.has(k)),
			fb.filter((k) => kl.has(k))
		);
		const folge = lokalSortiert ? ordne(fl, fs) : ordne(fs, fl);

		return folge.flatMap((k) => {
			const [eb, el, es] = [kb.get(k), kl.get(k), ks.get(k)];
			const name = (e: unknown) => (istObjekt(e) ? String(e.titel ?? e.name) : String(e));
			const stelle = [...pfad, `„${name(el ?? es)}“`];
			if (el !== undefined && es !== undefined) return [werte(eb, el, es, stelle)];
			const da = el ?? es;
			if (eb === undefined) return [da]; // hier oder dort neu
			if (gleich(eb, da)) return []; // auf der anderen Seite gelöscht
			konflikte.push({ feld: stelle.join(', '), lokal: el, server: es });
			return [da];
		});
	}

	return { charakter: werte(basis ?? {}, lokal, server, []) as Charakter, konflikte };
}

/** Jede Notiz braucht vor dem ersten Abgleich eine eigene Kennung, im Import darf sie fehlen */
export function mitNotizKennungen(c: Charakter, neueKennung: () => string = () => crypto.randomUUID()): Charakter {
	const benutzt = new Set<string>();
	let geaendert = false;
	const notizen = c.notizen?.map((n) => {
		const id = n.id && !benutzt.has(n.id) ? n.id : neueKennung();
		benutzt.add(id);
		if (id === n.id) return n;
		geaendert = true;
		return { ...n, id };
	});
	return geaendert ? { ...c, notizen } : c;
}

/** Ein Charakter, wie ihn das Gerät aufbewahrt. `null` als Dokument heißt gelöscht. */
export type Eintrag = {
	dokument: Charakter | null;
	/** Stand, den Gerät und Server zuletzt gemeinsam hatten */
	basis: Charakter | null;
	/** Nummer dieses Stands auf dem Server, 0 = dort noch nie gespeichert */
	rev: number;
	/** abgeschickt, aber noch ohne Antwort */
	unterwegs?: Charakter | null;
};
export type ServerStand = { dokument: Charakter | null; rev: number };

export const neuerEintrag = (dokument: Charakter): Eintrag => ({ dokument, basis: null, rev: 0 });

/** Gibt es etwas, das der Server noch nicht hat? */
export const istOffen = (e: Eintrag) => !gleich(e.dokument, e.basis);

/** Vor dem Absenden von `dokument` mit `rev` speichern, damit eine verlorene Antwort nicht schadet */
export const schickeAb = (e: Eintrag): Eintrag => ({ ...e, unterwegs: e.dokument });

/** Der Server hat das Abgeschickte angenommen. Inzwischen Geändertes bleibt offen. */
export function bestaetige(e: Eintrag, rev: number): Eintrag {
	if (e.unterwegs === undefined || rev <= e.rev) return e;
	return { dokument: e.dokument, basis: e.unterwegs, rev };
}

export type Empfang = {
	eintrag: Eintrag;
	konflikte: Konflikt[];
	/** Löschen traf auf Bearbeiten, der Charakter bleibt deshalb erhalten */
	wiederhergestellt: boolean;
};

/**
 * Stand vom Server, beim Abholen oder als Antwort 409. Anfragen zu einem Charakter dürfen sich nicht überholen,
 * das Gerät schickt sie nacheinander.
 */
export function empfange(e: Eintrag, vomServer: ServerStand): Empfang {
	const { dokument: server, rev } = vomServer;
	const ohne = (eintrag: Eintrag): Empfang => ({ eintrag, konflikte: [], wiederhergestellt: false });
	if (rev === e.rev) return ohne(e);
	// Der Server kennt weniger als dieses Gerät: Dort wurde ein Backup eingespielt. Dann gilt der Stand von hier.
	if (rev < e.rev) return ohne({ dokument: e.dokument, basis: server, rev });
	// Das ist unser eigener Stand, nur die Antwort darauf kam nie an
	if (e.unterwegs !== undefined && gleich(e.unterwegs, server)) return ohne(bestaetige(e, rev));

	if (!istOffen(e)) return ohne({ dokument: server, basis: server, rev });
	const neu = (dokument: Charakter | null): Eintrag => ({ dokument, basis: server, rev });
	if (e.dokument && server) {
		const { charakter, konflikte } = fuehreZusammen(e.basis, e.dokument, server);
		return { eintrag: neu(charakter), konflikte, wiederhergestellt: false };
	}
	const bleibt = e.dokument ?? server;
	return { eintrag: neu(bleibt), konflikte: [], wiederhergestellt: bleibt !== null };
}
