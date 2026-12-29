import { json } from '@sveltejs/kit';
import { fotoBereit } from '#lib/server/foto.ts';
import type { RequestHandler } from './$types';

/** Wer ist angemeldet? Braucht als einzige Anfrage den Konto-Kopf nicht, das Gerät lernt sein Konto erst hier. */
export const GET: RequestHandler = ({ locals }) => json({ ...locals.nutzer, foto: fotoBereit() });
