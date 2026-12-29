import { db } from './db.ts';
import { hashePasswort, pruefePasswort } from './passwort.ts';

/** admin verwaltet den Server und darf auch Runden leiten, gm darf Runden anlegen, spieler nur mitspielen */
export type Rolle = 'admin' | 'gm' | 'spieler';

export type Konto = {
	id: number;
	name: string;
	rolle: Rolle;
	passwort_hash: string | null;
	gesperrt: 0 | 1;
	sitzungsversion: number;
	angelegt_am: number;
	/** verknüpftes Konto bei Pocket ID, siehe oidc.ts */
	oidc: string | null;
};

/** Runden anlegen und dafür einladen. Wer eine Runde schon leitet, behält sie auch ohne dieses Recht. */
export const darfLeiten = (konto: { rolle: Rolle } | null | undefined) => konto?.rolle === 'admin' || konto?.rolle === 'gm';

/** Fehler, dessen Text der Nutzer sehen darf */
export class Abgelehnt extends Error {}

const FELDER = 'id, name, rolle, passwort_hash, gesperrt, sitzungsversion, angelegt_am, oidc';

export const MAX_NAME = 40;
const saubererName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ');
/** „Änne“ und „änne“ sind derselbe Name. SQLite selbst kennt Groß und Klein nur bei A bis Z. */
export const namensSchluessel = (name: string) => saubererName(name).toLowerCase();

export const holeKonto = (id: number) => db().prepare(`SELECT ${FELDER} FROM persons WHERE id = ?`).get(id) as Konto | undefined;
export const findeKonto = (name: string) =>
	db().prepare(`SELECT ${FELDER} FROM persons WHERE name_key = ?`).get(namensSchluessel(name)) as Konto | undefined;
export const alleKonten = () => db().prepare(`SELECT ${FELDER} FROM persons ORDER BY gesperrt, name_key`).all() as Konto[];

function pruefeName(name: string, eigeneId?: number): string {
	const sauber = saubererName(name);
	if (!sauber) throw new Abgelehnt('Bitte gib einen Namen ein.');
	if (sauber.length > MAX_NAME) throw new Abgelehnt(`Der Name darf höchstens ${MAX_NAME} Zeichen haben.`);
	const anderes = findeKonto(sauber);
	if (anderes && anderes.id !== eigeneId) throw new Abgelehnt(`„${anderes.name}“ ist schon vergeben. Bitte wähle einen anderen Namen.`);
	return sauber;
}

/** Nur in einer Transaktion aufrufen, die auch prüft, ob das Konto entstehen darf */
export function legeKontoAn(name: string, rolle: Rolle, hash: string): Konto {
	const sauber = pruefeName(name);
	const { lastInsertRowid } = db()
		.prepare('INSERT INTO persons (name, name_key, rolle, passwort_hash, angelegt_am) VALUES (?, ?, ?, ?, ?)')
		.run(sauber, namensSchluessel(sauber), rolle, hash, Date.now());
	return holeKonto(Number(lastInsertRowid))!;
}

/** Meldet alle Geräte ab, das eigene bekommt danach ein neues Cookie */
export function setzePasswortHash(id: number, hash: string): Konto {
	db().prepare('UPDATE persons SET passwort_hash = ?, sitzungsversion = sitzungsversion + 1 WHERE id = ?').run(hash, id);
	return holeKonto(id)!;
}

export async function aenderePasswort(id: number, bisher: string, neu: string): Promise<Konto> {
	if (!(await pruefePasswort(bisher, holeKonto(id)?.passwort_hash))) throw new Abgelehnt('Das bisherige Passwort stimmt nicht.');
	return setzePasswortHash(id, await hashePasswort(neu));
}

export async function pruefeEigenesPasswort(id: number, passwort: string) {
	if (!(await pruefePasswort(passwort, holeKonto(id)?.passwort_hash))) throw new Abgelehnt('Das Passwort stimmt nicht.');
}

export const findeOidc = (oidc: string) => db().prepare(`SELECT ${FELDER} FROM persons WHERE oidc = ?`).get(oidc) as Konto | undefined;

/** false, wenn die Kennung schon zu einem anderen Konto gehört */
export function verknuepfeOidc(id: number, oidc: string): boolean {
	return db().transaction(() => {
		const anderes = findeOidc(oidc);
		if (anderes && anderes.id !== id) return false;
		db().prepare('UPDATE persons SET oidc = ? WHERE id = ?').run(oidc, id);
		return true;
	})();
}

/** Aussperren kann man sich damit nicht, jedes Konto hat ein Passwort */
export const loeseOidc = (id: number) => void db().prepare('UPDATE persons SET oidc = NULL WHERE id = ?').run(id);

export function meldeGeraeteAb(id: number): Konto {
	db().prepare('UPDATE persons SET sitzungsversion = sitzungsversion + 1 WHERE id = ?').run(id);
	return holeKonto(id)!;
}

export function benenneUm(id: number, name: string) {
	const sauber = pruefeName(name, id);
	db().prepare('UPDATE persons SET name = ?, name_key = ? WHERE id = ?').run(sauber, namensSchluessel(sauber), id);
}

/** Das Admin-Konto bleibt, wie es ist: Sonst könnte am Ende niemand mehr verwalten */
function holeAnderes(id: number): Konto {
	const konto = holeKonto(id);
	if (!konto) throw new Abgelehnt('Dieses Konto gibt es nicht.');
	if (konto.rolle === 'admin') throw new Abgelehnt('Das Admin-Konto lässt sich hier nicht ändern.');
	return konto;
}

export function setzeRolle(id: number, rolle: 'gm' | 'spieler') {
	holeAnderes(id);
	db().transaction(() => {
		db().prepare('UPDATE persons SET rolle = ? WHERE id = ?').run(rolle, id);
		if (rolle === 'spieler') {
			db()
				.prepare(`UPDATE invites SET widerrufen_am = ? WHERE art = 'runde' AND ersteller_id = ? AND benutzt_am IS NULL AND widerrufen_am IS NULL`)
				.run(Date.now(), id);
		}
	})();
}

/** Sperren wirkt sofort auf allen Geräten und macht offene Links von und für dieses Konto ungültig */
export function setzeGesperrt(id: number, gesperrt: boolean) {
	holeAnderes(id);
	db().transaction(() => {
		db().prepare('UPDATE persons SET gesperrt = ?, sitzungsversion = sitzungsversion + 1 WHERE id = ?').run(gesperrt ? 1 : 0, id);
		if (gesperrt) {
			db()
				.prepare('UPDATE invites SET widerrufen_am = ? WHERE (ersteller_id = ? OR person_id = ?) AND benutzt_am IS NULL AND widerrufen_am IS NULL')
				.run(Date.now(), id, id);
		}
	})();
}

export async function meldeAn(name: string, passwort: string): Promise<Konto> {
	const konto = findeKonto(name);
	if (!(await pruefePasswort(passwort, konto?.passwort_hash))) throw new Abgelehnt('Name oder Passwort stimmt nicht.');
	// Neu lesen: Während der Prüfung kann das Konto gesperrt worden sein
	const aktuell = holeKonto(konto!.id)!;
	if (aktuell.gesperrt) throw new Abgelehnt('Dieses Konto ist gesperrt.');
	return aktuell;
}
