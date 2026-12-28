import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { datenOrdner } from './db.ts';

/**
 * Signiert die Anmelde-Cookies. SESSION_SECRET aus der Umgebung geht vor, sonst erzeugt der erste Start einen
 * Zufallswert in DATA_DIR/session-secret.
 */
let ausDatei: string | undefined;

function leseOderErzeuge(): string {
	const datei = path.join(datenOrdner(), 'session-secret');
	try {
		const wert = fs.readFileSync(datei, 'utf8').trim();
		if (wert) return wert;
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
	}
	const neu = crypto.randomBytes(48).toString('base64');
	fs.mkdirSync(datenOrdner(), { recursive: true });
	// Erst ganz schreiben, dann umbenennen: Nach einem Absturz bleibt keine halbe Datei zurück
	const teil = `${datei}.${process.pid}.teil`;
	fs.writeFileSync(teil, `${neu}\n`, { mode: 0o600, flush: true });
	fs.renameSync(teil, datei);
	return neu;
}

export const geheimnis = () => process.env.SESSION_SECRET || (ausDatei ??= leseOderErzeuge());
