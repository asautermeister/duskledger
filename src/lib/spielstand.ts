import type { Charakter } from './charakter.ts';
import { berechne, gesamtstufe } from './werte.ts';

/**
 * Spielstand ändern nach docs/regeln.md. Reine Funktionen: Der übergebene Charakter bleibt unverändert, und in
 * `stand` werden nur die betroffenen Felder geschrieben, damit der Abgleich echte Änderungen erkennt.
 * Gewürfelt wird am Tisch, hier kommen nur die Ergebnisse an.
 */

type Stand = NonNullable<Charakter['stand']>;
export type Zauber = NonNullable<NonNullable<Charakter['zauber']>['liste']>[number];

/** Alles, was sich verbrauchen und zurücknehmen lässt */
export type Vorrat =
	| { art: 'platz'; grad: number }
	| { art: 'pakt' }
	| { art: 'ressource'; name: string }
	| { art: 'trefferwuerfel'; klasse: string };

export type Ergebnis = {
	/** dasselbe Objekt wie vorher, wenn sich nichts geändert hat */
	charakter: Charakter;
	/** was der Spieler jetzt wissen oder würfeln muss */
	hinweise: string[];
};

const begrenze = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Eingaben aus Zahlenfeldern: leer, negativ oder krumm wird zu einer brauchbaren Anzahl */
const anzahlAus = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0);

const mitStand = (c: Charakter, aenderung: Stand): Charakter => ({ ...c, stand: { ...c.stand, ...aenderung } });
const unveraendert = (charakter: Charakter, ...hinweise: string[]): Ergebnis => ({ charakter, hinweise });

/**
 * Spielstand zum Anzeigen: Fehlendes gilt als voll, Unmögliches (etwa nach einem Import mit weniger TP) wird
 * auf den erlaubten Bereich gebracht.
 */
export function leseStand(c: Charakter) {
	const s = c.stand ?? {};
	const tp = begrenze(s.tp ?? c.tp.max, 0, c.tp.max);
	const erfolge = tp > 0 ? 0 : begrenze(s.todeswuerfe?.erfolge ?? 0, 0, 3);
	const fehlschlaege = tp > 0 ? 0 : begrenze(s.todeswuerfe?.fehlschlaege ?? 0, 0, 3);
	const lage: 'wach' | 'stirbt' | 'stabil' | 'tot' = tp > 0 ? 'wach' : fehlschlaege === 3 ? 'tot' : erfolge === 3 ? 'stabil' : 'stirbt';
	return {
		tp,
		tpTemporaer: Math.max(0, s.tpTemporaer ?? 0),
		todeswuerfe: { erfolge, fehlschlaege },
		lage,
		konzentration: tp > 0 ? (s.konzentration ?? null) : null,
		zustaende: s.zustaende ?? []
	};
}

/** Wie viel von einem Vorrat da ist. Gibt es ihn nicht, ist alles 0. */
export function leseVorrat(c: Charakter, v: Vorrat) {
	const s = c.stand ?? {};
	let max = 0;
	let verbraucht = 0;
	switch (v.art) {
		case 'platz':
			max = c.zauber?.plaetze?.[v.grad - 1] ?? 0;
			verbraucht = s.plaetzeVerbraucht?.[v.grad - 1] ?? 0;
			break;
		case 'pakt':
			max = Math.max(0, c.zauber?.paktplaetze?.anzahl ?? 0);
			verbraucht = s.paktVerbraucht ?? 0;
			break;
		case 'ressource':
			max = c.ressourcen?.find((r) => r.name === v.name)?.max ?? 0;
			verbraucht = s.ressourcenVerbraucht?.[v.name] ?? 0;
			break;
		case 'trefferwuerfel':
			max = c.klassen.find((k) => k.klasse === v.klasse)?.stufe ?? 0;
			verbraucht = s.trefferwuerfelVerbraucht?.[v.klasse] ?? 0;
	}
	verbraucht = begrenze(verbraucht, 0, max);
	return { max, verbraucht, frei: max - verbraucht };
}

function setzeVerbraucht(c: Charakter, v: Vorrat, n: number): Charakter {
	if (leseVorrat(c, v).verbraucht === n) return c;
	const s = c.stand ?? {};
	switch (v.art) {
		case 'platz': {
			const alle = (c.zauber?.plaetze ?? []).map((_, i) => s.plaetzeVerbraucht?.[i] ?? 0);
			return mitStand(c, { plaetzeVerbraucht: alle.with(v.grad - 1, n) });
		}
		case 'pakt':
			return mitStand(c, { paktVerbraucht: n });
		case 'ressource':
			return mitStand(c, { ressourcenVerbraucht: { ...s.ressourcenVerbraucht, [v.name]: n } });
		case 'trefferwuerfel':
			return mitStand(c, { trefferwuerfelVerbraucht: { ...s.trefferwuerfelVerbraucht, [v.klasse]: n } });
	}
}

const vorratName = (v: Vorrat) =>
	v.art === 'platz' ? `Zauberplatz Grad ${v.grad}` : v.art === 'pakt' ? 'Paktplatz' : v.art === 'ressource' ? v.name : `Trefferwürfel ${v.klasse}`;

/** Verbrauchen, aber nur, wenn genug da ist */
export function verbrauche(c: Charakter, v: Vorrat, anzahl = 1): Ergebnis {
	const n = anzahlAus(anzahl);
	const { verbraucht, frei } = leseVorrat(c, v);
	if (n > frei) return unveraendert(c, `${vorratName(v)}: nur noch ${frei} übrig.`);
	return unveraendert(setzeVerbraucht(c, v, verbraucht + n));
}

/** Verbrauchtes zurücknehmen, höchstens bis der Vorrat voll ist */
export function gibZurueck(c: Charakter, v: Vorrat, anzahl = 1): Charakter {
	return setzeVerbraucht(c, v, Math.max(0, leseVorrat(c, v).verbraucht - anzahlAus(anzahl)));
}

/** Letzte Aktion zurücknehmen: Spielstand von vorher, Notizen und alles andere bleiben, wie sie jetzt sind */
export function nimmZurueck(jetzt: Charakter, vorher: Charakter): Charakter {
	const { stand: _, ...rest } = jetzt;
	return vorher.stand ? { ...rest, stand: vorher.stand } : rest;
}

const TOT = 'Drei Fehlschläge: Der Charakter ist tot.';
const SOFORT_TOT = 'Der Schaden ist so hoch, dass der Charakter sofort tot ist.';

export function schaden(c: Charakter, menge: number, kritisch = false): Ergebnis {
	const n = anzahlAus(menge);
	const s = leseStand(c);
	if (n === 0 || s.lage === 'tot') return unveraendert(c);

	const abgefangen = Math.min(s.tpTemporaer, n);
	const rest = n - abgefangen;
	const temporaer: Stand = abgefangen ? { tpTemporaer: s.tpTemporaer - abgefangen } : {};

	if (s.tp === 0) {
		if (rest === 0) return unveraendert(mitStand(c, temporaer));
		const sofort = rest >= c.tp.max;
		// Wer stabil war, fängt mit den Todeswürfen von vorn an
		const bisher = s.lage === 'stabil' ? { erfolge: 0, fehlschlaege: 0 } : s.todeswuerfe;
		const fehlschlaege = sofort ? 3 : Math.min(3, bisher.fehlschlaege + (kritisch ? 2 : 1));
		return {
			charakter: mitStand(c, { ...temporaer, todeswuerfe: { ...bisher, fehlschlaege } }),
			hinweise: [sofort ? SOFORT_TOT : fehlschlaege === 3 ? TOT : `Schaden bei 0 TP: ${kritisch ? 'zwei Fehlschläge' : 'ein Fehlschlag'}.`]
		};
	}

	if (rest < s.tp) {
		return {
			charakter: mitStand(c, rest ? { ...temporaer, tp: s.tp - rest } : temporaer),
			// Auch Schaden, den temporäre TP abfangen, gefährdet die Konzentration
			hinweise: s.konzentration ? [`Konzentration auf „${s.konzentration}“: KON-Rettungswurf gegen SG ${Math.max(10, Math.floor(n / 2))}.`] : []
		};
	}

	const sofort = rest - s.tp >= c.tp.max;
	const hinweise = [sofort ? SOFORT_TOT : '0 TP: bewusstlos. Zu Beginn jedes eigenen Zugs einen Todesrettungswurf machen.'];
	if (s.konzentration) hinweise.push(`Die Konzentration auf „${s.konzentration}“ endet.`);
	return {
		charakter: mitStand(c, {
			...temporaer,
			tp: 0,
			todeswuerfe: { erfolge: 0, fehlschlaege: sofort ? 3 : 0 },
			...(s.konzentration ? { konzentration: null } : {})
		}),
		hinweise
	};
}

/** Heilen. Holt auch Tote zurück, denn eine Wiederbelebung wird genauso eingetragen. */
export function heile(c: Charakter, menge: number): Ergebnis {
	const s = leseStand(c);
	const tp = Math.min(c.tp.max, s.tp + anzahlAus(menge));
	if (tp === s.tp) return unveraendert(c);
	return {
		// Konzentration mitschreiben: Ein bei 0 TP übergangener Rest darf nicht wieder auftauchen
		charakter: mitStand(c, s.tp === 0 ? { tp, todeswuerfe: { erfolge: 0, fehlschlaege: 0 }, konzentration: null } : { tp }),
		hinweise: s.lage === 'tot' ? ['Der Charakter war tot. Das geht nur mit einer Wiederbelebung.'] : []
	};
}

/** Temporäre TP addieren sich nicht. Der Spieler entscheidet, ob er die alten oder die neuen nimmt. */
export function setzeTemporaereTp(c: Charakter, menge: number): Charakter {
	const n = anzahlAus(menge);
	return n === leseStand(c).tpTemporaer ? c : mitStand(c, { tpTemporaer: n });
}

/** `eins` und `zwanzig` sind die gewürfelte 1 und 20 */
export type Todeswurf = 'erfolg' | 'fehlschlag' | 'eins' | 'zwanzig';

export function todeswurf(c: Charakter, wurf: Todeswurf): Ergebnis {
	const { lage, todeswuerfe } = leseStand(c);
	if (lage !== 'stirbt') return unveraendert(c);
	if (wurf === 'zwanzig') return { charakter: heile(c, 1).charakter, hinweise: ['Gewürfelte 20: wieder wach mit 1 TP.'] };
	if (wurf === 'erfolg') {
		const erfolge = todeswuerfe.erfolge + 1;
		return erfolge === 3 ? stabilisiere(c) : unveraendert(mitStand(c, { todeswuerfe: { ...todeswuerfe, erfolge } }));
	}
	const fehlschlaege = Math.min(3, todeswuerfe.fehlschlaege + (wurf === 'eins' ? 2 : 1));
	return unveraendert(mitStand(c, { todeswuerfe: { ...todeswuerfe, fehlschlaege } }), ...(fehlschlaege === 3 ? [TOT] : []));
}

/** Dritter Erfolg oder Hilfe von anderen */
export function stabilisiere(c: Charakter): Ergebnis {
	if (leseStand(c).lage !== 'stirbt') return unveraendert(c);
	return unveraendert(
		mitStand(c, { todeswuerfe: { erfolge: 3, fehlschlaege: 0 } }),
		'Stabil: keine Todesrettungswürfe mehr, aber weiter bewusstlos.'
	);
}

export type Wirkweise = { art: 'frei' } | { art: 'ritual' } | Exclude<Vorrat, { art: 'trefferwuerfel' }>;

/**
 * Womit sich ein Zauber gerade wirken lässt, die sparsamste Möglichkeit zuerst. Leer heißt: nichts mehr übrig.
 * Kostet ein Zauber eine Ressource, geht er nur darüber.
 */
export function wirkweisen(c: Charakter, z: Zauber): Wirkweise[] {
	if (z.kostet !== undefined) {
		const v = { art: 'ressource', name: z.kostet } as const;
		return leseVorrat(c, v).frei > 0 ? [v] : [];
	}
	if (z.grad === 0) return [{ art: 'frei' }];
	const pakt = c.zauber?.paktplaetze;
	const paktFrei = pakt && pakt.grad >= z.grad && leseVorrat(c, { art: 'pakt' }).frei > 0;
	const plaetze = (c.zauber?.plaetze ?? []).flatMap((_, i) =>
		i + 1 >= z.grad && leseVorrat(c, { art: 'platz', grad: i + 1 }).frei > 0 ? [{ art: 'platz', grad: i + 1 } as const] : []
	);
	return [
		// Paktplätze kommen schon nach einer kurzen Rast wieder
		...(paktFrei ? [{ art: 'pakt' } as const] : []),
		...plaetze,
		...(z.ritual ? [{ art: 'ritual' } as const] : [])
	];
}

const gleich = (a: Wirkweise, b: Wirkweise) =>
	a.art === b.art && (a.art !== 'platz' || a.grad === (b as typeof a).grad) && (a.art !== 'ressource' || a.name === (b as typeof a).name);

export function wirke(c: Charakter, z: Zauber, mit: Wirkweise): Ergebnis {
	const { tp, konzentration } = leseStand(c);
	if (tp === 0) return unveraendert(c, 'Bei 0 TP kannst du nicht zaubern.');
	if (!wirkweisen(c, z).some((w) => gleich(w, mit))) return unveraendert(c, `„${z.name}“ lässt sich so gerade nicht wirken.`);

	const bezahlt = mit.art === 'frei' || mit.art === 'ritual' ? c : verbrauche(c, mit).charakter;
	const wuerfe = wurfHinweise(c, z, mit);
	if (!z.konzentration) return unveraendert(bezahlt, ...wuerfe);
	return {
		charakter: konzentration === z.name ? bezahlt : mitStand(bezahlt, { konzentration: z.name }),
		hinweise: [...wuerfe, ...(konzentration && konzentration !== z.name ? [`Die Konzentration auf „${konzentration}“ endet.`] : [])]
	};
}

/** Was nach dem Wirken zu würfeln ist. Der Schaden im Format gilt für den eigenen Grad des Zaubers. */
export function wurfHinweise(c: Charakter, z: Zauber, mit: Wirkweise): string[] {
	const { zauberSg } = berechne(c);
	const grad = mit.art === 'platz' ? mit.grad : mit.art === 'pakt' ? (c.zauber?.paktplaetze?.grad ?? z.grad) : z.grad;
	const hinweise: string[] = [];
	if (z.rettung) hinweise.push(`${z.rettung}-Rettungswurf der Ziele${zauberSg === null ? '' : ` gegen SG ${zauberSg}`}.`);
	if (z.schaden) hinweise.push(`Würfle ${z.schaden} Schaden${grad > z.grad ? ` (gilt für Grad ${z.grad}, mit Grad ${grad} vielleicht mehr)` : ''}.`);
	return hinweise;
}

export const beendeKonzentration = (c: Charakter): Charakter => (c.stand?.konzentration ? mitStand(c, { konzentration: null }) : c);

/** Zustände der Regeln von 2014. Erschöpfung zählt in Stufen und steht deshalb für sich. */
export const ZUSTAENDE = [
	'Betäubt', 'Bewusstlos', 'Bezaubert', 'Blind', 'Festgesetzt', 'Gelähmt', 'Gepackt', 'Kampfunfähig',
	'Liegend', 'Taub', 'Unsichtbar', 'Verängstigt', 'Vergiftet', 'Versteinert'
] as const;

const istErschoepfung = (z: string) => /^erschöpf/i.test(z);
const mitZustaenden = (c: Charakter, zustaende: string[]) => mitStand(c, { zustaende });

export function setzeZustand(c: Charakter, name: string, an: boolean): Charakter {
	const jetzt = leseStand(c).zustaende;
	const n = name.trim();
	if (!n || jetzt.includes(n) === an) return c;
	return mitZustaenden(c, an ? [...jetzt, n] : jetzt.filter((z) => z !== n));
}

/** 0 heißt nicht erschöpft. Steht nur „Erschöpft“ ohne Zahl da, ist das Stufe 1. */
export function leseErschoepfung(c: Charakter): number {
	const z = leseStand(c).zustaende.find(istErschoepfung);
	return z ? begrenze(Number(z.match(/\d+/)?.[0] ?? 1), 1, 6) : 0;
}

export function setzeErschoepfung(c: Charakter, stufe: number): Charakter {
	const n = begrenze(anzahlAus(stufe), 0, 6);
	if (n === leseErschoepfung(c)) return c;
	return mitZustaenden(c, [...leseStand(c).zustaende.filter((z) => !istErschoepfung(z)), ...(n ? [`Erschöpfung ${n}`] : [])]);
}

const TOTE_RASTEN_NICHT = 'Der Charakter ist tot, eine Rast hilft nicht.';

function erholeRessourcen(c: Charakter, arten: readonly string[]): Charakter {
	const kurz = setzeVerbraucht(c, { art: 'pakt' }, 0);
	return (c.ressourcen ?? [])
		.filter((r) => arten.includes(r.erholung))
		.reduce((d, r) => setzeVerbraucht(d, { art: 'ressource', name: r.name }, 0), kurz);
}

/**
 * Kurze Rast. Der Spieler trägt ein, wie viele Trefferwürfel je Klasse er würfelt und wie viele TP das ergibt
 * (KON-Modifikator je Würfel schon eingerechnet).
 */
export function kurzeRast(c: Charakter, trefferwuerfel: Record<string, number> = {}, geheilt = 0): Ergebnis {
	if (leseStand(c).lage === 'tot') return unveraendert(c, TOTE_RASTEN_NICHT);
	let neu = c;
	for (const [klasse, n] of Object.entries(trefferwuerfel)) {
		const e = verbrauche(neu, { art: 'trefferwuerfel', klasse }, n);
		// Ganz oder gar nicht: Mit zu vielen Würfeln stimmt auch die Heilung nicht
		if (e.hinweise.length) return unveraendert(c, ...e.hinweise);
		neu = e.charakter;
	}
	return unveraendert(heile(erholeRessourcen(neu, ['kurz']), geheilt).charakter);
}

export function langeRast(c: Charakter): Ergebnis {
	const s = leseStand(c);
	if (s.lage === 'tot') return unveraendert(c, TOTE_RASTEN_NICHT);

	let neu = erholeRessourcen(heile(c, c.tp.max).charakter, ['kurz', 'lang']);
	(c.zauber?.plaetze ?? []).forEach((_, i) => (neu = setzeVerbraucht(neu, { art: 'platz', grad: i + 1 }, 0)));
	neu = beendeKonzentration(setzeTemporaereTp(neu, 0));

	// Die Hälfte aller Trefferwürfel kommt zurück, bei mehreren Klassen die größten zuerst
	let zurueck = Math.max(1, Math.floor(gesamtstufe(c) / 2));
	for (const { klasse } of c.klassen.toSorted((a, b) => (b.trefferwuerfel ?? 8) - (a.trefferwuerfel ?? 8))) {
		const v = { art: 'trefferwuerfel', klasse } as const;
		const n = Math.min(zurueck, leseVorrat(neu, v).verbraucht);
		neu = gibZurueck(neu, v, n);
		zurueck -= n;
	}

	const hinweise: string[] = [];
	if (s.tp === 0) hinweise.push('Nach den Regeln braucht man zu Beginn einer langen Rast mindestens 1 TP.');
	if (s.zustaende.some(istErschoepfung)) hinweise.push('Erschöpfung sinkt um eine Stufe, wenn du gegessen und getrunken hast. Bitte selbst anpassen.');
	return { charakter: neu, hinweise };
}
