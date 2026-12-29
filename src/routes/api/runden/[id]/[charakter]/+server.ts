import { json } from '@sveltejs/kit';
import type { Fehler } from '#lib/schnittstelle.ts';
import { bogenFuerGm } from '#lib/server/runden.ts';
import type { RequestHandler } from './$types';

/** Nennt der Browser mit `?rev=` den Stand, den er schon hat, kommt nur bei einer Änderung ein Dokument */
export const GET: RequestHandler = ({ params, locals, url }) => {
	const stand = bogenFuerGm(Number(params.id), locals.nutzer!.id, params.charakter);
	if (!stand) return json({ fehler: ['Diesen Charakter gibt es in der Runde nicht.'] } satisfies Fehler, { status: 404 });
	return url.searchParams.get('rev') === String(stand.rev) ? new Response(null, { status: 204 }) : json(stand);
};
