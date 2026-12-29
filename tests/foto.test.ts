import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { leseFund, pruefeAuswahl, uebernimmFund, type Fund } from '#lib/foto.ts';
import { lade } from './hilfe.ts';

/** Statt der Claude API antwortet ein eigener Server. Alle Einträge sind erfunden, nichts stammt aus Büchern. */
let gesendet: { kopf: Record<string, unknown>; koerper: any } | undefined;
let antwort: { status: number; daten: unknown };
const api = createServer((q, a) => {
	let text = '';
	q.on('data', (d) => (text += d));
	q.on('end', () => {
		gesendet = { kopf: q.headers, koerper: JSON.parse(text) };
		a.writeHead(antwort.status, { 'content-type': 'application/json', 'x-should-retry': 'false' }).end(JSON.stringify(antwort.daten));
	});
});
await new Promise<void>((ok) => api.listen(0, '127.0.0.1', ok));

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'duskledger-'));
process.env.DATA_DIR = ordner;
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
const { db } = await import('#lib/server/db.ts');
const { POST } = await import('../src/routes/api/foto/+server.ts');
const ich = await import('../src/routes/api/ich/+server.ts');

after(() => {
	api.close();
	db().close();
	fs.rmSync(ordner, { recursive: true });
});

const zauber = {
	name: 'Nebelglocke', grad: 2, konzentration: true, ritual: false, zeit: '1 Aktion', reichweite: '18 m', rettung: 'keiner', schaden: '', kurz: 'Erfundener Testzauber.', quelle: ''
};
const ohneWirkung = { rk: 0, rettungswuerfe: 0, initiative: 0, zauberSg: 0, zauberangriff: 0, fertigkeiten: [], vorteil: [], attribute: [] };
const gegenstaende = [
	{
		...ohneWirkung, name: 'Testhandschuh', seltenheit: 'selten', einstimmung: true, rk: 1, notiz: 'Erfunden.',
		fertigkeiten: [{ fertigkeit: 'Athletik', bonus: 2 }], vorteil: ['Heimlichkeit', 'Heimlichkeit'], attribute: [{ attribut: 'STR', mindestens: 19 }]
	},
	{ ...ohneWirkung, name: 'Testlöffel', seltenheit: 'keine Angabe', einstimmung: false, notiz: '' }
];
const fund = { zauber: [zauber], merkmale: [{ name: 'Teststolz', text: 'Erfundenes Merkmal.', quelle: '' }], gegenstaende, unsicher: ['Teststolz', 'Gibt es nicht'] };
const nachricht = (inhalt: unknown, stop_reason = 'end_turn') => ({
	status: 200,
	daten: {
		id: 'msg_1', type: 'message', role: 'assistant', model: 'test', stop_reason, usage: { input_tokens: 1, output_tokens: 1 },
		content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt) }]
	}
});
let konto = 0;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
const schicke = async (bild: Uint8Array<ArrayBuffer> = JPEG, typ = 'image/jpeg', id = ++konto) => {
	const request = new Request('http://localhost/api/foto', { method: 'POST', headers: { 'content-type': typ }, body: bild });
	const a = await POST({ request, locals: { nutzer: { id, name: 'Ada', rolle: 'spieler' } } } as unknown as Parameters<typeof POST>[0]);
	return { status: a.status, daten: (await a.json()) as any };
};

const konsole = console.error;
beforeEach(() => {
	console.error = konsole;
	process.env.ANTHROPIC_API_KEY = 'test-schluessel';
	delete process.env.FOTO_MODELL;
	gesendet = undefined;
	antwort = nachricht(fund);
});

test('Foto: Einträge kommen im Format des Charakters zurück', async () => {
	const { status, daten } = await schicke();
	assert.equal(status, 200);
	assert.deepEqual(daten, {
		zauber: [{ name: 'Nebelglocke', grad: 2, konzentration: true, zeit: '1 Aktion', reichweite: '18 m', kurz: 'Erfundener Testzauber.' }],
		merkmale: [{ name: 'Teststolz', text: 'Erfundenes Merkmal.' }],
		gegenstaende: [
			{
				name: 'Testhandschuh', einstimmung: true, notiz: 'Erfunden.', seltenheit: 'selten',
				wirkung: { rk: 1, fertigkeiten: { Athletik: 2 }, vorteil: ['Heimlichkeit'], attribute: { STR: 19 } }
			},
			{ name: 'Testlöffel' }
		],
		unsicher: ['Teststolz']
	} satisfies Fund);
	assert.equal(gesendet?.koerper.model, 'claude-haiku-5-5');
	assert.equal(gesendet?.koerper.messages[0].content[0].source.data, Buffer.from(JPEG).toString('base64'));
	assert.equal(gesendet?.kopf.authorization, 'Bearer test-schluessel');
});

test('Foto: Modell umstellbar, leere Angabe gilt als Standard', async () => {
	process.env.FOTO_MODELL = 'claude-opus-5-6';
	await schicke();
	assert.equal(gesendet?.koerper.model, 'claude-opus-5-6');
	process.env.FOTO_MODELL = '';
	await schicke();
	assert.equal(gesendet?.koerper.model, 'claude-haiku-5-5');
});

test('Foto: ohne Schlüssel gibt es die Funktion nicht', async () => {
	const frage = async () => (await ich.GET({ locals: { nutzer: { id: 1, name: 'Ada', rolle: 'spieler' } } } as Parameters<typeof ich.GET>[0])).json();
	assert.deepEqual(await frage(), { id: 1, name: 'Ada', rolle: 'spieler', foto: true });
	process.env.ANTHROPIC_API_KEY = '';
	assert.equal((await frage()).foto, false);
	assert.equal((await schicke()).status, 404);
	assert.equal(gesendet, undefined);
});

test('Foto: Falsches geht gar nicht erst an die KI', async () => {
	assert.equal((await schicke(new Uint8Array([1, 2, 3, 4]))).status, 400);
	assert.equal((await schicke(new Uint8Array())).status, 400);
	assert.equal((await schicke(JPEG, 'image/png')).status, 415);
	const gross = new Uint8Array(2 * 1024 * 1024 + 1);
	gross.set(JPEG);
	assert.equal((await schicke(gross)).status, 413);
	assert.equal(gesendet, undefined);
});

test('Foto: Limit gilt je Konto', async () => {
	for (let i = 0; i < 30; i++) assert.equal((await schicke(JPEG, 'image/jpeg', 9001)).status, 200);
	assert.equal((await schicke(JPEG, 'image/jpeg', 9001)).status, 429);
	assert.equal((await schicke(JPEG, 'image/jpeg', 9002)).status, 200);
});

test('Foto: Fehler der KI werden verständlich, der Schlüssel bleibt geheim', async () => {
	const log: string[] = [];
	console.error = (...t: unknown[]) => void log.push(t.join(' '));
	const fehler = (status: number, type: string) => ({ status, daten: { type: 'error', error: { type, message: 'Grund' } } });
	const faelle: [typeof antwort, number, RegExp][] = [
		[fehler(401, 'authentication_error'), 502, /Schlüssel/],
		[fehler(429, 'rate_limit_error'), 503, /überlastet/],
		[fehler(529, 'overloaded_error'), 503, /überlastet/],
		[nachricht(fund, 'refusal'), 422, /abgelehnt/],
		[nachricht('{"zauber": [', 'max_tokens'), 422, /zu viel/],
		[nachricht(fund, 'schema_enforcement_failed'), 502, /unbrauchbar/],
		[nachricht('kein JSON'), 502, /unbrauchbar/],
		[nachricht({ zauber: 'x' }), 502, /unbrauchbar/]
	];
	for (const [a, status, text] of faelle) {
		antwort = a;
		const r = await schicke();
		assert.equal(r.status, status);
		assert.match(r.daten.fehler[0], text);
	}
	assert.ok(log.length > 0);
	assert.ok(!log.join().includes('test-schluessel'));
});

test('Fund: unmögliche Einträge fallen weg', () => {
	const f = leseFund({ zauber: [{ name: 'A', grad: 12 }, { name: 'B', grad: 0 }], merkmale: [{ name: '', text: 'x' }, { name: 'C' }], gegenstaende: [{ name: 'D', wirkung: { attribute: { STR: 99 } } }, { name: 'E', wirkung: { vorteil: [] } }], unsicher: [] });
	assert.deepEqual(f.zauber, [{ name: 'B', grad: 0 }]);
	assert.deepEqual(f.merkmale, [{ name: 'C', text: '' }]);
	assert.deepEqual(f.gegenstaende, [{ name: 'E' }]);
});

test('Übernehmen: Neues kommt dazu, Gleichnamiges wird ersetzt und behält Name und Kosten', () => {
	const c = lade('beispiele/mira.json', {
		ressourcen: [{ name: 'Glocke', max: 1, erholung: 'lang' }],
		zauber: { attribut: 'INT', liste: [{ name: 'Nebel-Glocke', grad: 1, kostet: 'Glocke' }, { name: 'Anderer', grad: 0 }] }
	});
	const vorher = structuredClone(c);
	const neu = uebernimmFund(c, { zauber: [{ name: 'Nebelglocke', grad: 2, kurz: 'neu' }, { name: 'Dritter', grad: 3 }], merkmale: [{ name: 'Teststolz', text: 'x' }], gegenstaende: [] });
	assert.deepEqual(c, vorher);
	assert.equal(neu.zauber?.attribut, 'INT');
	assert.deepEqual(neu.zauber?.liste, [
		{ name: 'Nebel-Glocke', grad: 2, kurz: 'neu', kostet: 'Glocke' },
		{ name: 'Anderer', grad: 0 },
		{ name: 'Dritter', grad: 3 }
	]);
	assert.equal(neu.merkmale?.at(-1)?.name, 'Teststolz');
	assert.equal(uebernimmFund(c, { zauber: [], merkmale: [], gegenstaende: [] }).zauber, c.zauber);
});

test('Auswahl: leere Felder fallen weg, ohne Namen geht es nicht', () => {
	const c = lade('beispiele/mira.json');
	const p = pruefeAuswahl(c, { zauber: [{ name: ' Nebelglocke ', grad: 2, zeit: '', ritual: false }], merkmale: [], gegenstaende: [] });
	assert.deepEqual(p, { ok: true, auswahl: { zauber: [{ name: 'Nebelglocke', grad: 2 }], merkmale: [], gegenstaende: [] } });
	assert.equal(pruefeAuswahl(c, { zauber: [], merkmale: [{ name: ' ', text: 'x' }], gegenstaende: [] }).ok, false);
});

test('Gegenstände: angelegt und Menge bleiben, Zusätze in Klammern unterscheiden', () => {
	const c = lade('beispiele/mira.json', { ausruestung: [{ name: 'Testhandschuh', menge: 2, angelegt: true }, { name: 'Trank (klein)' }] });
	const auswahl = { zauber: [], merkmale: [], gegenstaende: [{ name: 'Testhandschuh', wirkung: { rk: 1 } }, { name: 'Trank (groß)' }] };
	assert.deepEqual(uebernimmFund(c, auswahl).ausruestung, [
		{ name: 'Testhandschuh', menge: 2, angelegt: true, wirkung: { rk: 1 } },
		{ name: 'Trank (klein)' },
		{ name: 'Trank (groß)' }
	]);
	const p = pruefeAuswahl(c, { ...auswahl, gegenstaende: [{ name: 'Neu', wirkung: { rk: 'viel' as unknown as number } }] });
	assert.ok(!p.ok);
	assert.match(p.fehler[0], /^Ausrüstung, 3\. Eintrag, Wirkung, RK: /);
});
