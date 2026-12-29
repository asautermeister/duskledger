import { json } from '@sveltejs/kit';
import type { Fehler } from '#lib/schnittstelle.ts';
import { uebersichtFuerGm } from '#lib/server/runden.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, locals }) => {
	const uebersicht = uebersichtFuerGm(Number(params.id), locals.nutzer!.id);
	return uebersicht ? json(uebersicht) : json({ fehler: ['Diese Runde gibt es nicht.'] } satisfies Fehler, { status: 404 });
};
