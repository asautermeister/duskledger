import crypto from 'node:crypto';
import { db } from './db.ts';
import { Abgelehnt, darfLeiten, holeKonto, legeKontoAn, setzePasswortHash, type Konto } from './konten.ts';
import { hashePasswort } from './passwort.ts';
import { holeRunde, nimmAuf } from './runden.ts';

/** `gm` legt ein neues GM-Konto an, `runde` nimmt in eine Runde auf, `reset` setzt das Passwort eines bestehenden Kontos */
export type LinkArt = 'gm' | 'runde' | 'reset';
export const TAGE = { gm: 7, runde: 7, reset: 2 } as const satisfies Record<LinkArt, number>;
const TAG = 86_400_000;

type Link = {
	id: number;
	art: LinkArt;
	notiz: string | null;
	person_id: number | null;
	/** bei reset: wessen Passwort */
	person: string | null;
	ersteller: string | null;
	/** bei runde: wohin er führt */
	runde_id: number | null;
	runde: string | null;
	ablauf: number;
	benutzt_am: number | null;
	benutzt_von: string | null;
	widerrufen_am: number | null;
};

const ABFRAGE = `
	SELECT i.id, i.art, i.notiz, i.person_id, p.name AS person, e.name AS ersteller, i.runde_id, r.name AS runde, i.ablauf, i.benutzt_am, b.name AS benutzt_von, i.widerrufen_am
	FROM invites i
	LEFT JOIN persons p ON p.id = i.person_id
	LEFT JOIN persons e ON e.id = i.ersteller_id
	LEFT JOIN persons b ON b.id = i.benutzt_von
	LEFT JOIN runden r ON r.id = i.runde_id`;

const hashe = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

function erstelle(art: LinkArt, ersteller: number | null, personId: number | null, notiz: string | null, rundeId: number | null = null): string {
	const token = crypto.randomBytes(24).toString('base64url');
	const jetzt = Date.now();
	db()
		.prepare('INSERT INTO invites (token_hash, art, notiz, person_id, ersteller_id, runde_id, erstellt_am, ablauf) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
		.run(hashe(token), art, notiz, personId, ersteller, rundeId, jetzt, jetzt + TAGE[art] * TAG);
	return token;
}

const kurzeNotiz = (notiz: string) => notiz.trim().slice(0, 80) || null;
/** Gibt den Token zurück, danach ist er nicht mehr abrufbar */
export const ladeGmEin = (ersteller: number, notiz: string) => erstelle('gm', ersteller, null, kurzeNotiz(notiz));

/** Wer die Runde nicht leitet oder keine Runden mehr leiten darf, kann auch niemanden einladen: Der Link legt Konten an */
export function ladeInRundeEin(gmId: number, rundeId: number, notiz: string): string {
	if (holeRunde(rundeId)?.gm_id !== gmId) throw new Abgelehnt('Diese Runde leitest du nicht.');
	if (!darfLeiten(holeKonto(gmId))) throw new Abgelehnt('Der Admin hat dir das Leiten von Runden entzogen. Einladen geht deshalb nicht.');
	return erstelle('runde', gmId, null, kurzeNotiz(notiz), rundeId);
}

/** Ein neuer Reset-Link macht ältere für dasselbe Konto ungültig. Ohne Ersteller kommt er vom Server selbst. */
export function erstelleReset(ersteller: number | null, personId: number): string {
	const konto = holeKonto(personId);
	if (!konto) throw new Abgelehnt('Dieses Konto gibt es nicht.');
	if (konto.gesperrt) throw new Abgelehnt(`„${konto.name}“ ist gesperrt.`);
	return db().transaction(() => {
		db()
			.prepare(`UPDATE invites SET widerrufen_am = ? WHERE art = 'reset' AND person_id = ? AND benutzt_am IS NULL AND widerrufen_am IS NULL`)
			.run(Date.now(), personId);
		return erstelle('reset', ersteller, personId, null);
	})();
}

export const findeLink = (token: string) =>
	db()
		.prepare(`${ABFRAGE} WHERE i.token_hash = ? AND i.benutzt_am IS NULL AND i.widerrufen_am IS NULL AND i.ablauf > ?`)
		.get(hashe(token), Date.now()) as Link | undefined;

export type LinkStand = 'offen' | 'benutzt' | 'widerrufen' | 'abgelaufen';
const stand = (l: Link): LinkStand => (l.benutzt_am ? 'benutzt' : l.widerrufen_am ? 'widerrufen' : l.ablauf <= Date.now() ? 'abgelaufen' : 'offen');

const mitStand = (l: Link) => ({ ...l, stand: stand(l) });
/** Für die Verwaltung. Einladungen in Runden gehen nur deren GM etwas an. */
export const letzteLinks = () => (db().prepare(`${ABFRAGE} WHERE i.runde_id IS NULL ORDER BY i.id DESC LIMIT 30`).all() as Link[]).map(mitStand);
export const offeneRundenLinks = (rundeId: number) =>
	(db().prepare(`${ABFRAGE} WHERE i.runde_id = ? ORDER BY i.id DESC`).all(rundeId) as Link[]).map(mitStand).filter((l) => l.stand === 'offen');

/** Ohne Runde nur Links aus der Verwaltung, sonst nur die dieser Runde */
export function widerrufe(id: number, rundeId: number | null = null) {
	db()
		.prepare('UPDATE invites SET widerrufen_am = ? WHERE id = ? AND runde_id IS ? AND benutzt_am IS NULL AND widerrufen_am IS NULL')
		.run(Date.now(), id, rundeId);
}

const UNGUELTIG = 'Dieser Link ist ungültig, abgelaufen oder schon benutzt.';
const verbrauche = (link: Link, personId: number) =>
	db().prepare('UPDATE invites SET benutzt_am = ?, benutzt_von = ? WHERE id = ?').run(Date.now(), personId, link.id);

/** Alles oder nichts: Der Link ist erst verbraucht, wenn das Konto steht, und gilt nur einmal */
export async function loeseEin(token: string, name: string, passwort: string): Promise<Konto> {
	if (!findeLink(token)) throw new Abgelehnt(UNGUELTIG);
	const hash = await hashePasswort(passwort);
	return db().transaction(() => {
		const link = findeLink(token);
		if (!link) throw new Abgelehnt(UNGUELTIG);
		const konto = link.art === 'reset' ? setzePasswortHash(link.person_id!, hash) : legeKontoAn(name, link.art === 'gm' ? 'gm' : 'spieler', hash);
		if (link.art === 'runde') nimmAuf(link.runde_id!, konto.id);
		verbrauche(link, konto.id);
		return konto;
	})();
}

/** Mit einem bestehenden Konto in die Runde. Gibt die Runde zurück. */
export function trittBei(token: string, personId: number): number {
	return db().transaction(() => {
		const link = findeLink(token);
		if (link?.art !== 'runde') throw new Abgelehnt(UNGUELTIG);
		nimmAuf(link.runde_id!, personId);
		verbrauche(link, personId);
		return link.runde_id!;
	})();
}
