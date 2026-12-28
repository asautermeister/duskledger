import { json } from '@sveltejs/kit';
import { uebersicht } from '#lib/server/charaktere.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => json(uebersicht(locals.nutzer!.id));
