import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'duskledger-'));
process.env.DATA_DIR = ordner;
const { db } = await import('#lib/server/db.ts');
const K = await import('#lib/server/konten.ts');
const O = await import('#lib/server/oidc.ts');
const S = await import('#lib/server/sitzung.ts');
const { hashePasswort } = await import('#lib/server/passwort.ts');
const start = await import('../src/routes/login/oidc/+server.ts');
const rueckkehr = await import('../src/routes/login/oidc/callback/+server.ts');

/** Nachgebauter Anbieter. `falsch` ändert das nächste ID-Token. */
let sub = 'mia-kennung';
let falsch: Record<string, unknown> = {};
const codes = new Map<string, { nonce: string; challenge: string; redirect: string }>();
const dienst = http.createServer((anfrage, antwort) => {
	const sende = (status: number, daten: unknown) => antwort.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(daten));
	if (anfrage.url === '/.well-known/openid-configuration') {
		return sende(200, { issuer: aussteller, authorization_endpoint: `${aussteller}/authorize`, token_endpoint: `${aussteller}/token` });
	}
	let text = '';
	anfrage.on('data', (d) => (text += d));
	anfrage.on('end', () => {
		const p = new URLSearchParams(text);
		const c = codes.get(p.get('code')!);
		codes.delete(p.get('code')!);
		const challenge = crypto.createHash('sha256').update(p.get('code_verifier')!).digest('base64url');
		const erlaubt = anfrage.headers.authorization === `Basic ${Buffer.from('app:geheim').toString('base64')}`;
		if (!c || !erlaubt || challenge !== c.challenge || p.get('redirect_uri') !== c.redirect) return sende(400, { error: 'invalid_grant' });
		const inhalt = { iss: aussteller, aud: 'app', sub, nonce: c.nonce, exp: Date.now() / 1000 + 60, ...falsch };
		sende(200, { id_token: `x.${Buffer.from(JSON.stringify(inhalt)).toString('base64url')}.x` });
	});
});
let aussteller = '';
before(async () => {
	await new Promise<void>((ok) => dienst.listen(0, '127.0.0.1', ok));
	aussteller = `http://127.0.0.1:${(dienst.address() as AddressInfo).port}`;
});
after(() => {
	dienst.close();
	db().close();
	fs.rmSync(ordner, { recursive: true });
});

type Konto = ReturnType<typeof K.legeKontoAn>;
let mia: Konto, tom: Konto;
beforeEach(async (t) => {
	db().exec('DELETE FROM persons');
	mia = K.legeKontoAn('Mia', 'spieler', await hashePasswort('Mias Passwort'));
	tom = K.legeKontoAn('Tom', 'spieler', 'x');
	Object.assign(process.env, { OIDC_ISSUER: `${aussteller}/`, OIDC_CLIENT_ID: 'app', OIDC_CLIENT_SECRET: 'geheim' });
	sub = 'mia-kennung';
	falsch = {};
	// Abgelehnte Versuche stehen im Log, hier stören sie nur
	(t as unknown as { mock: { method: typeof import('node:test').mock.method } }).mock.method(console, 'error', () => {});
});

/** Ein Browser mit Cookies */
function browser(konto: Konto | null) {
	const cookies = new Map<string, string>();
	const event = (url: URL) => ({
		url,
		locals: { nutzer: konto && { id: konto.id, name: konto.name, rolle: konto.rolle } },
		cookies: { get: (n: string) => cookies.get(n), set: (n: string, w: string) => cookies.set(n, w), delete: (n: string) => cookies.delete(n) },
		getClientAddress: () => '1.1.1.1'
	});
	const rufe = async (get: unknown, adresse: string) => {
		try {
			return ((await (get as Function)(event(new URL(adresse, 'https://app.example.org')))) as Response).headers.get('Location')!;
		} catch (e) {
			if (typeof e === 'object' && e && 'location' in e) return String(e.location);
			throw e;
		}
	};
	return {
		cookies,
		beginne: (ziel = '/') => rufe(start.GET, `/login/oidc?ziel=${encodeURIComponent(ziel)}`),
		verknuepfe: (id: number) => O.starteOidc(event(new URL('https://app.example.org/profil')).cookies as never, new URL('https://app.example.org/profil'), { ziel: '/profil', verknuepfe: id }),
		kehreZurueck: (suche: string) => rufe(rueckkehr.GET, `/login/oidc/callback?${suche}`),
		sitzung: () => S.kontoZuToken(cookies.get('duskledger_sitzung'))?.name ?? null
	};
}
/** Zustimmen beim Anbieter, gibt die Angaben der Rückkehr zurück */
function stimmeZu(adresse: string) {
	const p = new URL(adresse).searchParams;
	assert.equal(p.get('code_challenge_method'), 'S256');
	assert.equal(p.get('redirect_uri'), 'https://app.example.org/login/oidc/callback');
	const code = crypto.randomUUID();
	codes.set(code, { nonce: p.get('nonce')!, challenge: p.get('code_challenge')!, redirect: p.get('redirect_uri')! });
	return `code=${code}&state=${p.get('state')}`;
}

test('verknüpfen, dann damit anmelden und am Ziel ankommen', async () => {
	const b = browser(mia);
	assert.equal(await b.kehreZurueck(stimmeZu(await b.verknuepfe(mia.id))), '/profil?oidc=ok');
	const neu = browser(null);
	assert.equal(await neu.kehreZurueck(stimmeZu(await neu.beginne('/runden/3'))), '/runden/3');
	assert.equal(neu.sitzung(), 'Mia');
	assert.ok(!neu.cookies.has('duskledger_oidc'));
	K.loeseOidc(mia.id);
	const danach = browser(null);
	assert.equal(await danach.kehreZurueck(stimmeZu(await danach.beginne())), '/login?oidc=unbekannt');
	assert.equal(danach.sitzung(), null);
});

test('unbekannt oder gesperrt: kein neues Konto, keine Sitzung', async () => {
	const b = browser(null);
	assert.equal(await b.kehreZurueck(stimmeZu(await b.beginne())), '/login?oidc=unbekannt');
	assert.equal(K.alleKonten().length, 2);
	assert.ok(K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`));
	K.setzeGesperrt(mia.id, true);
	assert.equal(await b.kehreZurueck(stimmeZu(await b.beginne())), '/login?oidc=gesperrt');
	assert.equal(b.sitzung(), null);
});

test('eine Kennung gehört nur zu einem Konto, und die Kennung gilt nur bei ihrem Aussteller', async () => {
	assert.ok(K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`));
	assert.ok(K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`));
	const b = browser(tom);
	assert.equal(await b.kehreZurueck(stimmeZu(await b.verknuepfe(tom.id))), '/profil?oidc=vergeben');
	assert.equal(K.holeKonto(tom.id)?.oidc, null);
	K.verknuepfeOidc(mia.id, `https://alt.example.org ${sub}`);
	const neu = browser(null);
	assert.equal(await neu.kehreZurueck(stimmeZu(await neu.beginne())), '/login?oidc=unbekannt');
});

test('verknüpft wird nur das Konto, das begonnen hat', async () => {
	const b = browser(mia);
	const zurueck = stimmeZu(await b.verknuepfe(mia.id));
	const anderer = browser(tom);
	anderer.cookies.set('duskledger_oidc', b.cookies.get('duskledger_oidc')!);
	assert.equal(await anderer.kehreZurueck(zurueck), '/profil?oidc=fehler');
	assert.deepEqual([K.holeKonto(mia.id)?.oidc, K.holeKonto(tom.id)?.oidc], [null, null]);
});

test('Rückkehr ohne passenden Versuch, doppelt oder zu spät', async (t) => {
	K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`);
	const FEHLER = '/login?oidc=fehler';
	const b = browser(null);
	assert.equal(await b.kehreZurueck('code=x&state=y'), FEHLER);
	const zurueck = stimmeZu(await b.beginne());
	assert.equal(await browser(null).kehreZurueck(zurueck), FEHLER);
	assert.equal(await b.kehreZurueck(zurueck.replace(/state=.*/, 'state=anders')), FEHLER);
	await b.beginne();
	assert.equal(await b.kehreZurueck('error=access_denied'), FEHLER);
	const gut = stimmeZu(await b.beginne());
	assert.equal(await b.kehreZurueck(gut), '/');
	assert.equal(await b.kehreZurueck(gut), FEHLER);

	const spaet = browser(null);
	const adresse = stimmeZu(await spaet.beginne());
	t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 11 * 60_000 });
	assert.equal(await spaet.kehreZurueck(adresse), FEHLER);
	assert.equal(spaet.sitzung(), null);
});

test('ID-Token mit falschen Angaben zählt nicht', async () => {
	K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`);
	for (const f of [
		{ iss: 'https://boese.example.org' },
		{ aud: 'andere-app' },
		{ aud: ['app', 'andere-app'] },
		{ exp: Date.now() / 1000 - 120 },
		{ exp: undefined },
		{ nonce: 'alt' },
		{ sub: '' }
	]) {
		falsch = f;
		const b = browser(null);
		assert.equal(await b.kehreZurueck(stimmeZu(await b.beginne())), '/login?oidc=fehler', JSON.stringify(f));
		assert.equal(b.sitzung(), null);
	}
});

test('Cookies: selbst gebaut, verändert oder für einen anderen Zweck zählt nicht', async () => {
	const b = browser(null);
	await b.beginne();
	const ablauf = b.cookies.get('duskledger_oidc')!;
	assert.ok(S.packeAus('oidc', ablauf));
	assert.equal(S.packeAus('anderes', ablauf), null);
	assert.equal(S.kontoZuToken(ablauf), null);
	assert.equal(S.packeAus('oidc', S.erstelleToken(mia)), null);
	assert.equal(S.packeAus('oidc', `${Buffer.from('{"verknuepfe":1}').toString('base64url')}.${ablauf.split('.')[1]}`), null);
	for (const t of [undefined, '', 'x', '.']) assert.equal(S.packeAus('oidc', t), null);
});

test('Ziel nach der Anmeldung bleibt auf dieser Seite', async () => {
	K.verknuepfeOidc(mia.id, `${aussteller} ${sub}`);
	const b = browser(null);
	assert.equal(await b.kehreZurueck(stimmeZu(await b.beginne('//boese.example.org'))), '/');
});

test('nicht eingerichtet oder nicht erreichbar', async () => {
	process.env.OIDC_ISSUER = 'http://127.0.0.1:1';
	assert.equal(await browser(null).beginne('/profil'), '/login?oidc=fehler&ziel=%2Fprofil');
	process.env.OIDC_ISSUER = '';
	assert.equal(O.anbieter(), null);
	await assert.rejects(browser(null).beginne(), (e: { status?: number }) => e.status === 404);
});

test('Passwort vor dem Verknüpfen', async () => {
	await K.pruefeEigenesPasswort(mia.id, 'Mias Passwort');
	await assert.rejects(K.pruefeEigenesPasswort(mia.id, 'falsch'), K.Abgelehnt);
});
