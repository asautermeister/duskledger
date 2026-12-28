import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt) as (pw: string, salz: Buffer, laenge: number, o: crypto.ScryptOptions) => Promise<Buffer>;
const N = 16384;
const R = 8;
const P = 1;
const MAXMEM = 64 * 1024 * 1024;

export const MIN_PASSWORT = 8;
const MAX_PASSWORT = 200;

export async function hashePasswort(pw: string) {
	const salz = crypto.randomBytes(16);
	const hash = await scrypt(pw.normalize('NFC'), salz, 32, { N, r: R, p: P, maxmem: MAXMEM });
	return ['scrypt', N, R, P, salz.toString('base64url'), hash.toString('base64url')].join('$');
}

/** Damit ein unbekannter Name genauso lange braucht wie ein falsches Passwort */
const ERSATZ = `scrypt$${N}$${R}$${P}$${'A'.repeat(22)}$${'A'.repeat(43)}`;

export async function pruefePasswort(pw: string, gespeichert: string | null | undefined) {
	if (pw.length > MAX_PASSWORT) return false;
	const [, n, r, p, salz, hash] = (gespeichert ?? ERSATZ).split('$');
	const soll = Buffer.from(hash, 'base64url');
	const ist = await scrypt(pw.normalize('NFC'), Buffer.from(salz, 'base64url'), soll.length, { N: +n, r: +r, p: +p, maxmem: MAXMEM });
	return crypto.timingSafeEqual(ist, soll) && !!gespeichert;
}

export function passwortFehler(pw: string, wiederholt: string): string | null {
	if (pw.length < MIN_PASSWORT) return `Das Passwort braucht mindestens ${MIN_PASSWORT} Zeichen.`;
	if (pw.length > MAX_PASSWORT) return `Das Passwort darf höchstens ${MAX_PASSWORT} Zeichen haben.`;
	if (pw !== wiederholt) return 'Die beiden Passwörter stimmen nicht überein.';
	return null;
}
