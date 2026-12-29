import type { Cookies } from '@sveltejs/kit';
import crypto from 'node:crypto';
import { geheimnis } from './geheimnis.ts';
import { holeKonto, type Konto } from './konten.ts';

const COOKIE = 'duskledger_sitzung';
const TAGE = 180;

const signiere = (inhalt: string) => crypto.createHmac('sha256', geheimnis()).update(inhalt).digest('base64url');

export function gleich(ist: string, soll: string) {
	const [a, b] = [Buffer.from(ist), Buffer.from(soll)];
	return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Signiertes Cookie mit Konto und Sitzungsversion. Zählt die Version hoch (neues Passwort, Sperre), gelten
 * alle alten Cookies nicht mehr.
 */
export function erstelleToken(konto: Pick<Konto, 'id' | 'sitzungsversion'>, jetzt = Date.now()) {
	const inhalt = Buffer.from(JSON.stringify({ id: konto.id, v: konto.sitzungsversion, seit: jetzt })).toString('base64url');
	return `${inhalt}.${signiere(inhalt)}`;
}

export function kontoZuToken(token: string | undefined): Konto | null {
	const [inhalt, signatur] = token?.split('.') ?? [];
	if (!inhalt || !signatur) return null;
	if (!gleich(signatur, signiere(inhalt))) return null;
	const { id, v, seit } = JSON.parse(Buffer.from(inhalt, 'base64url').toString()) as { id: number; v: number; seit: number };
	if (Date.now() - seit > TAGE * 86_400_000) return null;
	const konto = holeKonto(id);
	return konto && !konto.gesperrt && konto.sitzungsversion === v ? konto : null;
}

/** Für andere Cookies. `zweck` fließt in die Signatur ein, damit keins als etwas anderes durchgeht, auch nicht als Sitzung. */
export function packe(zweck: string, daten: object) {
	const inhalt = Buffer.from(JSON.stringify(daten)).toString('base64url');
	return `${inhalt}.${signiere(`${zweck}.${inhalt}`)}`;
}
export function packeAus<T>(zweck: string, text: string | undefined): T | null {
	const [inhalt, signatur] = text?.split('.') ?? [];
	return inhalt && signatur && gleich(signatur, signiere(`${zweck}.${inhalt}`)) ? (JSON.parse(Buffer.from(inhalt, 'base64url').toString()) as T) : null;
}

export const leseSitzung = (cookies: Cookies) => kontoZuToken(cookies.get(COOKIE));

export function starteSitzung(cookies: Cookies, url: URL, konto: Konto) {
	cookies.set(COOKIE, erstelleToken(konto), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: TAGE * 86_400
	});
}

export const beendeSitzung = (cookies: Cookies) => cookies.delete(COOKIE, { path: '/' });

/** Ziel nach der Anmeldung: nur Pfade dieser Seite. Browser lesen „/\“ wie „//“, also als fremde Adresse. */
export const sicheresZiel = (ziel: string | null) =>
	ziel && ziel.startsWith('/') && !ziel.startsWith('//') && !/[\\\u0000-\u001f\u007f]/.test(ziel) ? ziel : '/';
