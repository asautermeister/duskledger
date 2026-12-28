import crypto from 'node:crypto';
import { db } from './db.ts';
import { Abgelehnt, holeKonto, legeKontoAn, setzePasswortHash, type Konto } from './konten.ts';
import { hashePasswort } from './passwort.ts';

/** `gm` legt ein neues GM-Konto an, `reset` setzt das Passwort eines bestehenden Kontos */
export type LinkArt = 'gm' | 'reset';
export const TAGE = { gm: 7, reset: 2 } as const satisfies Record<LinkArt, number>;
const TAG = 86_400_000;

type Link = {
	id: number;
	art: LinkArt;
	notiz: string | null;
	person_id: number | null;
	/** bei reset: wessen Passwort */
	person: string | null;
	ersteller: string | null;
	ablauf: number;
	benutzt_am: number | null;
	benutzt_von: string | null;
	widerrufen_am: number | null;
};

const ABFRAGE = `
	SELECT i.id, i.art, i.notiz, i.person_id, p.name AS person, e.name AS ersteller, i.ablauf, i.benutzt_am, b.name AS benutzt_von, i.widerrufen_am
	FROM invites i
	LEFT JOIN persons p ON p.id = i.person_id
	LEFT JOIN persons e ON e.id = i.ersteller_id
	LEFT JOIN persons b ON b.id = i.benutzt_von`;

const hashe = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

function erstelle(art: LinkArt, ersteller: number | null, personId: number | null, notiz: string | null): string {
	const token = crypto.randomBytes(24).toString('base64url');
	const jetzt = Date.now();
	db()
		.prepare('INSERT INTO invites (token_hash, art, notiz, person_id, ersteller_id, erstellt_am, ablauf) VALUES (?, ?, ?, ?, ?, ?, ?)')
		.run(hashe(token), art, notiz, personId, ersteller, jetzt, jetzt + TAGE[art] * TAG);
	return token;
}

/** Gibt den Token zurück, danach ist er nicht mehr abrufbar */
export const ladeGmEin = (ersteller: number, notiz: string) => erstelle('gm', ersteller, null, notiz.trim().slice(0, 80) || null);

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

export const letzteLinks = () => (db().prepare(`${ABFRAGE} ORDER BY i.id DESC LIMIT 30`).all() as Link[]).map((l) => ({ ...l, stand: stand(l) }));

export function widerrufe(id: number) {
	db().prepare('UPDATE invites SET widerrufen_am = ? WHERE id = ? AND benutzt_am IS NULL AND widerrufen_am IS NULL').run(Date.now(), id);
}

/** Alles oder nichts: Der Link ist erst verbraucht, wenn das Konto steht, und gilt nur einmal */
export async function loeseEin(token: string, name: string, passwort: string): Promise<Konto> {
	const ungueltig = 'Dieser Link ist ungültig, abgelaufen oder schon benutzt.';
	if (!findeLink(token)) throw new Abgelehnt(ungueltig);
	const hash = await hashePasswort(passwort);
	return db().transaction(() => {
		const link = findeLink(token);
		if (!link) throw new Abgelehnt(ungueltig);
		const konto = link.art === 'reset' ? setzePasswortHash(link.person_id!, hash) : legeKontoAn(name, 'gm', hash);
		db().prepare('UPDATE invites SET benutzt_am = ?, benutzt_von = ? WHERE id = ?').run(Date.now(), konto.id, link.id);
		return konto;
	})();
}
