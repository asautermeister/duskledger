import { error, redirect } from '@sveltejs/kit';
import { anbieter, OidcFehler, starteOidc } from '#lib/server/oidc.ts';
import { sicheresZiel } from '#lib/server/sitzung.ts';
import type { RequestHandler } from './$types';

/** Zum Anmelden beim Anbieter. Als GET, denn nach einem Formular verbietet die CSP die Weiterleitung nach außen. */
export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	if (!anbieter()) error(404, 'Pocket ID ist auf diesem Server nicht eingerichtet.');
	const ziel = sicheresZiel(url.searchParams.get('ziel'));
	if (locals.nutzer) redirect(303, ziel);
	let dorthin: string;
	try {
		dorthin = await starteOidc(cookies, url, { ziel, verknuepfe: null });
	} catch (e) {
		if (!(e instanceof OidcFehler)) throw e;
		console.error('Pocket ID:', e.message);
		redirect(303, `/login?oidc=fehler&ziel=${encodeURIComponent(ziel)}`);
	}
	// redirect() lässt keine fremden Adressen zu
	return new Response(null, { status: 303, headers: { Location: dorthin } });
};
