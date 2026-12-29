import { json } from '@sveltejs/kit';
import { pruefeCharakter, type Charakter } from '#lib/charakter.ts';
import { MAX_BYTES, type Fehler } from '#lib/schnittstelle.ts';
import { hole, speichere } from '#lib/server/charaktere.ts';
import type { RequestHandler } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ablehnen = (status: number, ...fehler: string[]) => json({ fehler } satisfies Fehler, { status });
// Fremde und unbekannte sehen gleich aus
const unbekannt = () => ablehnen(404, 'Diesen Charakter gibt es nicht.');

export const GET: RequestHandler = ({ params, locals }) => {
	const stand = hole(locals.nutzer!.id, params.id);
	return stand ? json(stand) : unbekannt();
};

/** Strenger als der Import: Das Gerät hat schon geprüft, und Gerät und Server müssen dasselbe Dokument haben */
function pruefe(eingabe: unknown): { dokument: Charakter } | { fehler: string[] } {
	const p = pruefeCharakter(eingabe);
	if (!p.ok) return { fehler: p.fehler };
	if (p.verworfen.length) return { fehler: p.verworfen.map((f) => `${f}: unbekanntes Feld`) };
	const kennungen = (p.charakter.notizen ?? []).map((n) => n.id);
	if (kennungen.includes(undefined) || new Set(kennungen).size < kennungen.length) {
		return { fehler: ['notizen: Jede Notiz braucht eine eigene id'] };
	}
	return { dokument: p.charakter };
}

export const PUT: RequestHandler = async ({ params, request, locals }) => {
	if (!UUID.test(params.id)) return unbekannt();
	const text = await request.text();
	if (Buffer.byteLength(text) > MAX_BYTES) return ablehnen(413, 'Der Charakter ist zu groß. Verkleinere das Porträt oder lösche alte Notizen mit Handschrift.');

	let daten: { rev?: unknown; dokument?: unknown } | null;
	try {
		daten = JSON.parse(text);
	} catch {
		return ablehnen(400, 'Das ist kein gültiges JSON.');
	}
	const rev = daten?.rev;
	if (typeof rev !== 'number' || !Number.isSafeInteger(rev) || rev < 0) return ablehnen(400, 'rev: fehlt oder ist ungültig');
	// Ein vergessenes Dokument darf nicht als Löschen zählen
	if (daten?.dokument === undefined) return ablehnen(400, 'dokument: fehlt');

	const p = daten.dokument === null ? { dokument: null } : pruefe(daten.dokument);
	if ('fehler' in p) return ablehnen(400, ...p.fehler);
	const e = speichere(locals.nutzer!.id, params.id, p.dokument, rev);
	if (e.art === 'fremd') return unbekannt();
	return e.art === 'konflikt' ? json(e.stand, { status: 409 }) : json({ rev: e.rev });
};
