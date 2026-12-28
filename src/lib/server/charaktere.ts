import type { ServerStand } from '#lib/abgleich.ts';
import type { Charakter } from '#lib/charakter.ts';
import type { Uebersicht } from '#lib/schnittstelle.ts';
import { db } from './db.ts';

type Zeile = { besitzer_id: number; dokument: string | null; rev: number };
const lies = (id: string) => db().prepare('SELECT besitzer_id, dokument, rev FROM charaktere WHERE id = ?').get(id) as Zeile | undefined;
const alsStand = (z: Zeile): ServerStand => ({ dokument: z.dokument === null ? null : JSON.parse(z.dokument), rev: z.rev });

export const uebersicht = (besitzer: number) =>
	db().prepare('SELECT id, rev FROM charaktere WHERE besitzer_id = ? ORDER BY id').all(besitzer) as Uebersicht;

/** undefined, wenn es ihn nicht gibt oder er jemand anderem gehört */
export function hole(besitzer: number, id: string): ServerStand | undefined {
	const z = lies(id);
	return z?.besitzer_id === besitzer ? alsStand(z) : undefined;
}

export type Gespeichert = { art: 'ok'; rev: number } | { art: 'konflikt'; stand: ServerStand } | { art: 'fremd' };

/** Nimmt nur an, was auf dem aktuellen Stand aufbaut. Das Dokument muss schon geprüft sein. */
export function speichere(besitzer: number, id: string, dokument: Charakter | null, bekannteRev: number): Gespeichert {
	return db().transaction((): Gespeichert => {
		const z = lies(id);
		if (z && z.besitzer_id !== besitzer) return { art: 'fremd' };
		if (bekannteRev !== (z?.rev ?? 0)) return { art: 'konflikt', stand: z ? alsStand(z) : { dokument: null, rev: 0 } };
		// Zeitstempel statt Zähler: Nach dem Einspielen eines Backups wird so keine Nummer zweimal vergeben
		const rev = Math.max(Date.now(), (z?.rev ?? 0) + 1);
		db()
			.prepare(
				`INSERT INTO charaktere (id, besitzer_id, dokument, rev) VALUES (?, ?, ?, ?)
				 ON CONFLICT (id) DO UPDATE SET dokument = excluded.dokument, rev = excluded.rev`
			)
			.run(id, besitzer, dokument && JSON.stringify(dokument), rev);
		return { art: 'ok', rev };
	})();
}
