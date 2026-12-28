import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import type { Senden } from '#lib/schnittstelle.ts';
import { lade } from './hilfe.ts';

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'duskledger-'));
process.env.DATA_DIR = ordner;
const { db } = await import('#lib/server/db.ts');
const { legeKontoAn, setzeGesperrt } = await import('#lib/server/konten.ts');
const { erstelleToken } = await import('#lib/server/sitzung.ts');
const { handle } = await import('../src/hooks.server.ts');
const liste = await import('../src/routes/api/charaktere/+server.ts');
const einzeln = await import('../src/routes/api/charaktere/[id]/+server.ts');

after(() => {
	db().close();
	fs.rmSync(ordner, { recursive: true });
});

const borin = lade('beispiele/borin.json');
const mira = lade('beispiele/mira.json');
type Konto = ReturnType<typeof legeKontoAn>;
let ada: Konto, gero: Konto;
let id: string;
beforeEach(() => {
	db().exec('DELETE FROM charaktere; DELETE FROM persons');
	ada = legeKontoAn('Ada', 'admin', 'x');
	gero = legeKontoAn('Gero', 'gm', 'x');
	id = crypto.randomUUID();
});

/** Anfrage durch hooks.server.ts wie im Betrieb. `kopf` ist das Konto, dem die Daten auf dem Gerät gehören. */
async function frage(konto: Konto | null, methode: 'GET' | 'PUT', ziel?: string, koerper?: unknown, kopf = konto?.id) {
	const request = new Request('http://localhost/api/charaktere', {
		method: methode,
		headers: kopf === undefined ? {} : { 'Duskledger-Konto': String(kopf) },
		body: koerper === undefined ? undefined : typeof koerper === 'string' ? koerper : JSON.stringify(koerper)
	});
	const event = {
		request,
		url: new URL(request.url),
		params: { id: ziel },
		locals: {},
		route: { id: ziel === undefined ? '/api/charaktere' : '/api/charaktere/[id]' },
		cookies: { get: () => (konto ? erstelleToken(konto) : undefined) }
	};
	const ausfuehren = ziel === undefined ? liste.GET : einzeln[methode];
	const antwort: Response = await handle({ event, resolve: (e: unknown) => (ausfuehren as Function)(e) } as never);
	return { status: antwort.status, daten: await antwort.json(), kopf: antwort.headers };
}
const speichere = (konto: Konto, daten: Partial<Senden> | object, ziel = id) => frage(konto, 'PUT', ziel, daten);

test('anlegen, auflisten, holen, ändern', async () => {
	const neu = await speichere(ada, { rev: 0, dokument: borin });
	assert.equal(neu.status, 200);
	assert.deepEqual((await frage(ada, 'GET')).daten, [{ id, rev: neu.daten.rev }]);
	assert.deepEqual((await frage(ada, 'GET', id)).daten, { dokument: borin, rev: neu.daten.rev });
	const danach = await speichere(ada, { rev: neu.daten.rev, dokument: mira });
	assert.ok(danach.daten.rev > neu.daten.rev);
	assert.deepEqual((await frage(ada, 'GET', id)).daten.dokument, mira);
	assert.equal(danach.kopf.get('Cache-Control'), 'private, no-store');
});

test('veralteter Stand: 409 mit dem Stand des Servers, nichts wird überschrieben', async () => {
	const { rev } = (await speichere(ada, { rev: 0, dokument: borin })).daten;
	for (const alt of [0, rev - 1, rev + 1]) {
		const k = await speichere(ada, { rev: alt, dokument: mira });
		assert.equal(k.status, 409);
		assert.deepEqual(k.daten, { dokument: borin, rev });
	}
	assert.deepEqual((await frage(ada, 'GET', id)).daten.dokument, borin);
});

test('nach einem Backup unbekannt: 409 mit rev 0, danach neu anlegen', async () => {
	const k = await speichere(ada, { rev: 1234, dokument: borin });
	assert.equal(k.status, 409);
	assert.deepEqual(k.daten, { dokument: null, rev: 0 });
	assert.equal((await speichere(ada, { rev: 0, dokument: borin })).status, 200);
});

test('löschen: Dokument weg, Eintrag bleibt, Wiederherstellen geht', async () => {
	const { rev } = (await speichere(ada, { rev: 0, dokument: borin })).daten;
	const weg = (await speichere(ada, { rev, dokument: null })).daten;
	assert.deepEqual((await frage(ada, 'GET', id)).daten, { dokument: null, rev: weg.rev });
	assert.equal((await frage(ada, 'GET')).daten.length, 1);
	assert.equal((db().prepare('SELECT dokument FROM charaktere').get() as { dokument: unknown }).dokument, null);
	assert.equal((await speichere(ada, { rev: weg.rev, dokument: borin })).status, 200);
});

test('fremde Charaktere: nicht lesbar, nicht änderbar, nicht löschbar, auch nicht für den Admin', async () => {
	const { rev } = (await speichere(gero, { rev: 0, dokument: borin })).daten;
	const gibtEsNicht = await frage(ada, 'GET', crypto.randomUUID());
	assert.equal(gibtEsNicht.status, 404);
	assert.deepEqual((await frage(ada, 'GET')).daten, []);
	for (const a of [
		await frage(ada, 'GET', id),
		await speichere(ada, { rev, dokument: mira }),
		await speichere(ada, { rev: 0, dokument: mira }),
		await speichere(ada, { rev, dokument: null })
	]) {
		assert.equal(a.status, 404);
		assert.deepEqual(a.daten, gibtEsNicht.daten);
	}
	assert.deepEqual((await frage(gero, 'GET', id)).daten, { dokument: borin, rev });
});

test('ohne Anmeldung, gesperrt oder mit anderem Konto im Browser: 401 statt Umleitung', async () => {
	assert.equal((await frage(null, 'GET')).status, 401);
	assert.equal((await frage(null, 'PUT', id, { rev: 0, dokument: borin }, ada.id)).status, 401);
	// Angemeldet als Gero, aber die Daten auf dem Gerät gehören Ada
	assert.equal((await frage(gero, 'PUT', id, { rev: 0, dokument: borin }, ada.id)).status, 401);
	assert.equal((await frage({ ...gero, sitzungsversion: 9 }, 'GET')).status, 401);
	setzeGesperrt(gero.id, true);
	assert.equal((await frage(gero, 'GET')).status, 401);
	assert.equal((db().prepare('SELECT COUNT(*) AS n FROM charaktere').get() as { n: number }).n, 0);
});

test('ungültige Daten werden abgelehnt und nicht gespeichert', async () => {
	const faelle: [unknown, RegExp][] = [
		['{', /JSON/],
		['null', /rev/],
		[{ dokument: borin }, /rev/],
		[{ rev: -1, dokument: borin }, /rev/],
		[{ rev: '0', dokument: borin }, /rev/],
		[{ rev: 0 }, /dokument: fehlt/],
		[{ rev: 0, dokument: { ...borin, rk: 'hoch' } }, /^rk:/],
		[{ rev: 0, dokument: { ...borin, besitzer: 1 } }, /besitzer: unbekannt/],
		[{ rev: 0, dokument: { ...borin, notizen: [{ titel: 'x', text: '' }] } }, /notizen/],
		[{ rev: 0, dokument: { ...borin, notizen: [1, 2].map(() => ({ id: 'a', titel: 'x', text: '' })) } }, /notizen/]
	];
	for (const [koerper, muster] of faelle) {
		const a = await frage(ada, 'PUT', id, koerper);
		assert.equal(a.status, 400, String(muster));
		assert.match(a.daten.fehler[0], muster);
	}
	const gross = { ...borin, aussehen: 'ä'.repeat(1024 * 1024) };
	assert.equal((await speichere(ada, { rev: 0, dokument: gross })).status, 413);
	for (const falsch of ['x', '../persons', id.toUpperCase().replace(/^./, 'A')]) {
		assert.equal((await speichere(ada, { rev: 0, dokument: borin }, falsch)).status, 404);
	}
	assert.deepEqual((await frage(ada, 'GET')).daten, []);
});
