import { json } from '@sveltejs/kit';
import { FOTO_TYP, MAX_BYTES, type Fehler, type FotoAntwort } from '#lib/schnittstelle.ts';
import { FotoFehler, fotoBereit, leseFoto } from '#lib/server/foto.ts';
import { limit } from '#lib/server/limit.ts';
import type { RequestHandler } from './$types';

/** Jedes Foto kostet den Betreiber Geld */
const fotoLimit = limit(30);
const ablehnen = (status: number, ...fehler: string[]) => json({ fehler } satisfies Fehler, { status });

/** Liest ein Foto und gibt nur Vorschläge zurück. Gespeichert wird hier nichts, das macht das Gerät. */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!fotoBereit()) return ablehnen(404, 'Das Lesen von Fotos ist auf diesem Server nicht eingerichtet.');
	if (request.headers.get('content-type') !== FOTO_TYP) return ablehnen(415, 'Das ist kein JPEG.');
	const bild = Buffer.from(await request.arrayBuffer());
	if (bild.length > MAX_BYTES) return ablehnen(413, 'Das Foto ist zu groß.');
	// Jedes JPEG beginnt so. Anderes würde die KI erst nach dem Hochladen ablehnen
	if (bild.length < 3 || bild.readUIntBE(0, 3) !== 0xffd8ff) return ablehnen(400, 'Das ist kein JPEG.');
	if (!fotoLimit.nimm(String(locals.nutzer!.id))) return ablehnen(429, 'Das waren viele Fotos auf einmal. Bitte mach in 15 Minuten weiter.');
	try {
		return json((await leseFoto(bild)) satisfies FotoAntwort);
	} catch (e) {
		if (e instanceof FotoFehler) return ablehnen(e.status, e.message);
		throw e;
	}
};
