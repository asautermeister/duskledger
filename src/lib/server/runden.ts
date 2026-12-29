import type { Charakter } from '#lib/charakter.ts';
import { kurzfassung, sichtFuerGm, steckbrief, type Bogenstand, type Uebersicht } from '#lib/runde.ts';
import { db } from './db.ts';
import { Abgelehnt, darfLeiten, holeKonto } from './konten.ts';

/**
 * Wer etwas darf, hängt an der einzelnen Runde: Leiten darf nur ihr GM, mitspielen nur ihre Mitglieder.
 * Der Admin hat hier keine Sonderrechte.
 */
type Runde = { id: number; name: string; gm_id: number; gm: string };

export const MAX_RUNDE = 60;
const ABFRAGE = 'SELECT r.id, r.name, r.gm_id, p.name AS gm FROM runden r JOIN persons p ON p.id = r.gm_id';

export const holeRunde = (id: number) => db().prepare(`${ABFRAGE} WHERE r.id = ?`).get(id) as Runde | undefined;
const istMitglied = (runde: number, person: number) =>
	db().prepare('SELECT 1 FROM runde_mitglieder WHERE runde_id = ? AND person_id = ?').get(runde, person) !== undefined;

function pruefeName(name: string) {
	const sauber = name.normalize('NFC').trim().replace(/\s+/g, ' ');
	if (!sauber) throw new Abgelehnt('Bitte gib der Runde einen Namen.');
	if (sauber.length > MAX_RUNDE) throw new Abgelehnt(`Der Name darf höchstens ${MAX_RUNDE} Zeichen haben.`);
	return sauber;
}

function nurGm(runde: number, person: number) {
	if (holeRunde(runde)?.gm_id !== person) throw new Abgelehnt('Diese Runde leitest du nicht.');
}

export function legeRundeAn(person: number, name: string): number {
	if (!darfLeiten(holeKonto(person))) throw new Abgelehnt('Runden anlegen dürfen nur GMs.');
	return Number(db().prepare('INSERT INTO runden (name, gm_id, angelegt_am) VALUES (?, ?, ?)').run(pruefeName(name), person, Date.now()).lastInsertRowid);
}

export function benenneRunde(runde: number, person: number, name: string) {
	nurGm(runde, person);
	db().prepare('UPDATE runden SET name = ? WHERE id = ?').run(pruefeName(name), runde);
}

/** Die Charaktere bleiben bei ihren Spielern, offene Links gelten nicht mehr */
export function loescheRunde(runde: number, person: number) {
	nurGm(runde, person);
	db().prepare('DELETE FROM runden WHERE id = ?').run(runde);
}

/** Geleitete und mitgespielte Runden */
export const meineRunden = (person: number) =>
	(
		db()
			.prepare(
				`SELECT r.id, r.name, r.gm_id, p.name AS gm, (SELECT COUNT(*) FROM runde_mitglieder m WHERE m.runde_id = r.id) AS spieler
				 FROM runden r JOIN persons p ON p.id = r.gm_id
				 WHERE r.gm_id = @person OR r.id IN (SELECT runde_id FROM runde_mitglieder WHERE person_id = @person)
				 ORDER BY r.name COLLATE NOCASE, r.id`
			)
			.all({ person }) as (Runde & { spieler: number })[]
	).map(({ gm_id, ...r }) => ({ ...r, leite: gm_id === person }));

/** undefined, wenn es die Runde nicht gibt oder man nichts mit ihr zu tun hat */
export function rundeFuer(runde: number, person: number) {
	const r = holeRunde(runde);
	if (!r || (r.gm_id !== person && !istMitglied(runde, person))) return undefined;
	return { id: r.id, name: r.name, gm: r.gm, leite: r.gm_id === person };
}

/** Nur in einer Transaktion aufrufen, die auch die Einladung verbraucht */
export function nimmAuf(runde: number, person: number) {
	const r = holeRunde(runde);
	if (!r) throw new Abgelehnt('Diese Runde gibt es nicht mehr.');
	if (r.gm_id === person) throw new Abgelehnt('Du leitest diese Runde selbst. Der Link ist für einen Spieler gedacht.');
	if (istMitglied(runde, person)) throw new Abgelehnt('Du bist schon in dieser Runde. Der Link bleibt für jemand anderen gültig.');
	db().prepare('INSERT INTO runde_mitglieder (runde_id, person_id) VALUES (?, ?)').run(runde, person);
}

/** Der GM entfernt einen Spieler, oder ein Spieler geht selbst. Ab dann sieht der GM die Charaktere nicht mehr. */
export function entferne(runde: number, person: number, wer: number) {
	if (person !== wer) nurGm(runde, wer);
	db().transaction(() => {
		db().prepare('DELETE FROM runde_mitglieder WHERE runde_id = ? AND person_id = ?').run(runde, person);
		db().prepare('UPDATE charaktere SET runde_id = NULL WHERE runde_id = ? AND besitzer_id = ?').run(runde, person);
	})();
}

/** Einen eigenen Charakter in die Runde stellen. War er in einer anderen, wechselt er. */
export function stelleHinein(runde: number, person: number, charakter: string) {
	if (!istMitglied(runde, person)) throw new Abgelehnt('In dieser Runde spielst du nicht mit.');
	const { changes } = db()
		.prepare('UPDATE charaktere SET runde_id = ? WHERE id = ? AND besitzer_id = ? AND dokument IS NOT NULL')
		.run(runde, charakter, person);
	if (!changes) throw new Abgelehnt('Diesen Charakter gibt es nicht.');
}

export function nimmHeraus(runde: number, person: number, charakter: string) {
	db().prepare('UPDATE charaktere SET runde_id = NULL WHERE runde_id = ? AND id = ? AND besitzer_id = ?').run(runde, charakter, person);
}

const lies = (dokument: string) => JSON.parse(dokument) as Charakter;
/** Ohne die großen und die privaten Teile, die in keiner Liste gebraucht werden */
const KURZ = `json_remove(c.dokument, '$.portrait', '$.notizen', '$.geschichte')`;
type Zeile = { id: string; dokument: string; besitzer_id: number; spieler: string };

const charaktereIn = (runde: number) =>
	db()
		.prepare(
			`SELECT c.id, ${KURZ} AS dokument, c.besitzer_id, p.name AS spieler
			 FROM charaktere c
			 JOIN runde_mitglieder m ON m.runde_id = c.runde_id AND m.person_id = c.besitzer_id
			 JOIN persons p ON p.id = c.besitzer_id
			 WHERE c.runde_id = ? AND c.dokument IS NOT NULL
			 ORDER BY p.name_key, c.id`
		)
		.all(runde) as Zeile[];

/** Für alle in der Runde: Namen der Spieler und Steckbriefe ihrer Charaktere */
export function mitglieder(runde: number) {
	const charaktere = charaktereIn(runde);
	const personen = db()
		.prepare('SELECT p.id, p.name FROM runde_mitglieder m JOIN persons p ON p.id = m.person_id WHERE m.runde_id = ? ORDER BY p.name_key')
		.all(runde) as { id: number; name: string }[];
	return personen.map((p) => ({
		...p,
		charaktere: charaktere.filter((c) => c.besitzer_id === p.id).map((c) => steckbrief(lies(c.dokument)))
	}));
}

/** Zum Hineinstellen und Herausnehmen: eigene Charaktere und in welcher Runde sie gerade sind */
export const eigeneCharaktere = (person: number) =>
	db()
		.prepare(
			`SELECT c.id, c.dokument ->> '$.name' AS name, r.id AS runde_id, r.name AS runde
			 FROM charaktere c LEFT JOIN runden r ON r.id = c.runde_id
			 WHERE c.besitzer_id = ? AND c.dokument IS NOT NULL
			 ORDER BY c.dokument ->> '$.name', c.id`
		)
		.all(person) as { id: string; name: string; runde_id: number | null; runde: string | null }[];

/** undefined, wenn man die Runde nicht leitet */
export function uebersichtFuerGm(runde: number, person: number): Uebersicht | undefined {
	if (holeRunde(runde)?.gm_id !== person) return undefined;
	const { spieler } = db().prepare('SELECT COUNT(*) AS spieler FROM runde_mitglieder WHERE runde_id = ?').get(runde) as { spieler: number };
	return { spieler, charaktere: charaktereIn(runde).map((c) => ({ id: c.id, spieler: c.spieler, ...kurzfassung(lies(c.dokument)) })) };
}

export function portraits(runde: number, person: number): Record<string, string> {
	if (holeRunde(runde)?.gm_id !== person) return {};
	const zeilen = db()
		.prepare(`SELECT id, dokument ->> '$.portrait' AS bild FROM charaktere WHERE runde_id = ? AND dokument ->> '$.portrait' IS NOT NULL`)
		.all(runde) as { id: string; bild: string }[];
	return Object.fromEntries(zeilen.map((z) => [z.id, z.bild]));
}

/** undefined, wenn man die Runde nicht leitet oder der Charakter nicht darin ist */
export function bogenFuerGm(runde: number, person: number, charakter: string): Bogenstand | undefined {
	const z = db()
		.prepare(
			`SELECT c.dokument, c.rev, p.name AS spieler
			 FROM charaktere c
			 JOIN runden r ON r.id = c.runde_id
			 JOIN runde_mitglieder m ON m.runde_id = r.id AND m.person_id = c.besitzer_id
			 JOIN persons p ON p.id = c.besitzer_id
			 WHERE c.id = ? AND r.id = ? AND r.gm_id = ? AND c.dokument IS NOT NULL`
		)
		.get(charakter, runde, person) as { dokument: string; rev: number; spieler: string } | undefined;
	return z && { dokument: sichtFuerGm(lies(z.dokument)), rev: z.rev, spieler: z.spieler };
}
