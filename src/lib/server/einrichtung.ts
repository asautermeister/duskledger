import crypto from 'node:crypto';
import { db } from './db.ts';
import { Abgelehnt, legeKontoAn, type Konto } from './konten.ts';
import { hashePasswort } from './passwort.ts';

/**
 * Solange es kein Konto gibt, führt jede Seite zu /einrichtung. Dort legt man mit einem Einmal-Code aus dem
 * Container-Log den Admin an, damit sich kein Fremder zuerst einträgt.
 */
const gibtKonten = () => db().prepare('SELECT 1 FROM persons LIMIT 1').get() !== undefined;
let fertig = false;
export const brauchtEinrichtung = () => !(fertig ||= gibtKonten());

// ohne leicht verwechselbare Zeichen (0/O, 1/I/L)
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let code: string | undefined;

/** Nur im Speicher, nach einem Neustart gibt es einen neuen */
export function einrichtungsCode() {
	code ??= Array.from({ length: 12 }, () => ZEICHEN[crypto.randomInt(ZEICHEN.length)]).join('');
	return code.replace(/(.{4})(?=.)/g, '$1-');
}

const hashe = (s: string) => crypto.createHash('sha256').update(s.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest();
export const codeStimmt = (eingabe: string) => crypto.timingSafeEqual(hashe(eingabe), hashe(einrichtungsCode()));

export async function legeAdminAn(name: string, passwort: string): Promise<Konto> {
	const hash = await hashePasswort(passwort);
	return db().transaction(() => {
		if (gibtKonten()) throw new Abgelehnt('Die Einrichtung ist schon abgeschlossen.');
		return legeKontoAn(name, 'admin', hash);
	})();
}
