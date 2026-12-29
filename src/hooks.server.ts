import { json, redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { KONTO_KOPF } from '#lib/schnittstelle.ts';
import { brauchtEinrichtung, einrichtungsCode } from '#lib/server/einrichtung.ts';
import { erstelleReset } from '#lib/server/einladungen.ts';
import { geheimnis } from '#lib/server/geheimnis.ts';
import { alleKonten } from '#lib/server/konten.ts';
import { leseSitzung } from '#lib/server/sitzung.ts';

export const init: ServerInit = () => {
	// Ohne beschreibbaren Datenordner soll schon der Start scheitern
	geheimnis();
	const adresse = process.env.ORIGIN?.replace(/\/+$/, '') ?? '';
	if (!adresse) console.warn('ORIGIN ist nicht gesetzt. Ohne die Adresse aus dem Browser lehnt die App Formulare ab.');
	if (brauchtEinrichtung()) {
		console.log(`Neue Installation: Einrichtung unter ${adresse}/einrichtung mit dem Code ${einrichtungsCode()}`);
	} else if (process.env.ADMIN_RESET === '1') {
		// Dem Admin kann sonst niemand helfen, wenn er sein Passwort vergisst
		const admin = alleKonten().find((k) => k.rolle === 'admin')!;
		console.log(`ADMIN_RESET: Neues Passwort für „${admin.name}“ unter ${adresse}/einladung/${erstelleReset(null, admin.id)}`);
		console.log('Danach ADMIN_RESET wieder entfernen.');
	}
};

/** Alles andere braucht eine Anmeldung. Dateien aus static/ und _app/ kommen hier gar nicht erst an. */
const OFFEN = ['/login', '/login/oidc', '/login/oidc/callback', '/einrichtung', '/einladung/[token]', '/huelle'];

const KOPFZEILEN = {
	'X-Robots-Tag': 'noindex, nofollow',
	'X-Content-Type-Options': 'nosniff',
	// same-origin: fremde Seiten sehen keine Einladungslinks. Nicht „no-referrer“,
	// dann schickt der Browser beim Absenden Origin: null und der CSRF-Schutz lehnt ab.
	'Referrer-Policy': 'same-origin',
	'X-Frame-Options': 'DENY',
	// Antworten enthalten Persönliches und gehören in keinen Zwischenspeicher
	'Cache-Control': 'private, no-store'
};

export const handle: Handle = async ({ event, resolve }) => {
	// Ohne die Gruppen (app) und (konto), leer ist die Startseite
	const route = event.route.id && (event.route.id.replace(/\/\([^)]+\)/g, '') || '/');
	const konto = leseSitzung(event.cookies);
	event.locals.nutzer = konto && { id: konto.id, name: konto.name, rolle: konto.rolle };

	// Die Schnittstelle leitet nie um: Das Gerät soll „abgemeldet“ erkennen und weiter offline arbeiten.
	// Es nennt immer das Konto, dem seine Daten gehören. Meldet sich im selben Browser jemand anderes an, landen sie
	// sonst im falschen Konto.
	if (route?.startsWith('/api/')) {
		const passt = route === '/api/ich' || event.request.headers.get(KONTO_KOPF) === String(event.locals.nutzer?.id);
		if (!event.locals.nutzer || !passt) {
			return json({ fehler: ['Nicht angemeldet.'] }, { status: 401, headers: KOPFZEILEN });
		}
	} else if (route) {
		// Ohne Route gibt es nur die Fehlerseite
		if (brauchtEinrichtung()) {
			if (route !== '/einrichtung' && route !== '/huelle') redirect(303, '/einrichtung');
		} else if (!event.locals.nutzer && !OFFEN.includes(route)) {
			const ziel = event.url.pathname + event.url.search;
			redirect(303, ziel === '/' ? '/login' : `/login?ziel=${encodeURIComponent(ziel)}`);
		} else if (route.startsWith('/verwaltung') && event.locals.nutzer?.rolle !== 'admin') {
			redirect(303, '/');
		}
	}

	const response = await resolve(event);
	for (const [name, wert] of Object.entries(KOPFZEILEN)) response.headers.set(name, wert);
	return response;
};
