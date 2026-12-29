import { redirect } from '@sveltejs/kit';
import { adresse } from '#lib/server/formular.ts';
import { findeOidc, verknuepfeOidc } from '#lib/server/konten.ts';
import { limit } from '#lib/server/limit.ts';
import { beendeOidc, OidcFehler } from '#lib/server/oidc.ts';
import { sicheresZiel, starteSitzung } from '#lib/server/sitzung.ts';
import type { RequestHandler } from './$types';

/** Jede Rückkehr löst eine Anfrage beim Anbieter aus */
const jeAdresse = limit(60);

/** Rückkehr vom Anbieter: anmelden oder das angemeldete Konto verknüpfen */
export const GET: RequestHandler = async (event) => {
	const { url, cookies, locals } = event;
	let e: Awaited<ReturnType<typeof beendeOidc>>;
	try {
		if (!jeAdresse.nimm(adresse(event))) throw new OidcFehler('Zu viele Versuche von dieser Adresse.');
		e = await beendeOidc(cookies, url);
	} catch (fehler) {
		if (!(fehler instanceof OidcFehler)) throw fehler;
		console.error('Pocket ID:', fehler.message);
		redirect(303, locals.nutzer ? '/profil?oidc=fehler' : '/login?oidc=fehler');
	}
	if (e.verknuepfe !== null) {
		// Nur für das Konto, das den Versuch begonnen hat und noch angemeldet ist
		if (locals.nutzer?.id !== e.verknuepfe) redirect(303, locals.nutzer ? '/profil?oidc=fehler' : '/login?oidc=fehler');
		redirect(303, `/profil?oidc=${verknuepfeOidc(e.verknuepfe, e.oidc) ? 'ok' : 'vergeben'}`);
	}
	const konto = findeOidc(e.oidc);
	if (!konto || konto.gesperrt) redirect(303, `/login?oidc=${konto ? 'gesperrt' : 'unbekannt'}`);
	starteSitzung(cookies, url, konto);
	redirect(303, sicheresZiel(e.ziel));
};
