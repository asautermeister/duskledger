import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import type { Charakter } from '#lib/charakter.ts';
import { kurzfassung, sichtFuerGm } from '#lib/runde.ts';
import { lade } from './hilfe.ts';

const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'duskledger-'));
process.env.DATA_DIR = ordner;
const { db } = await import('#lib/server/db.ts');
const K = await import('#lib/server/konten.ts');
const E = await import('#lib/server/einladungen.ts');
const R = await import('#lib/server/runden.ts');
const C = await import('#lib/server/charaktere.ts');
const { erstelleToken } = await import('#lib/server/sitzung.ts');
const { handle } = await import('../src/hooks.server.ts');
const liste = await import('../src/routes/api/runden/[id]/+server.ts');
const einzeln = await import('../src/routes/api/runden/[id]/[charakter]/+server.ts');

after(() => {
	db().close();
	fs.rmSync(ordner, { recursive: true });
});

const PW = 'ein gutes Passwort';
const abgelehnt = (muster: RegExp) => (e: unknown) => e instanceof K.Abgelehnt && muster.test(e.message);
const BILD = 'data:image/png;base64,AAAA';
const borin: Charakter = lade('beispiele/borin.json', {
	portrait: BILD,
	geschichte: { text: 'GEHEIME-GESCHICHTE' },
	notizen: [
		{ id: 'a', titel: 'GEHEIM-TITEL', text: 'GEHEIM-TEXT' },
		{ id: 'b', titel: 'GEHEIM-FALSCH', text: '', fuerGm: false },
		{ id: 'c', titel: 'Offen', text: 'für alle Augen des GM', fuerGm: true }
	]
});

type Konto = ReturnType<typeof K.legeKontoAn>;
let ada: Konto, gero: Konto, mia: Konto, tom: Konto;
let runde: number;
let id: string;
beforeEach(() => {
	db().exec('DELETE FROM runden; DELETE FROM invites; DELETE FROM charaktere; DELETE FROM persons');
	ada = K.legeKontoAn('Ada', 'admin', 'x');
	gero = K.legeKontoAn('Gero', 'gm', 'x');
	mia = K.legeKontoAn('Mia', 'spieler', 'x');
	tom = K.legeKontoAn('Tom', 'spieler', 'x');
	runde = R.legeRundeAn(gero.id, '  Die   Freitagsrunde ');
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), mia.id);
	id = lege(mia, borin);
	R.stelleHinein(runde, mia.id, id);
});

function lege(konto: Konto, c: Charakter) {
	const neu = crypto.randomUUID();
	assert.equal(C.speichere(konto.id, neu, c, 0).art, 'ok');
	return neu;
}

/** Anfrage durch hooks.server.ts wie im Betrieb */
async function frage(konto: Konto | null, charakter?: string, suche = '', r = runde) {
	const url = new URL(`http://localhost/api/runden/${r}${charakter ? `/${charakter}` : ''}${suche}`);
	const event = {
		request: new Request(url, { headers: konto ? { 'Duskledger-Konto': String(konto.id) } : {} }),
		url,
		params: { id: String(r), charakter },
		locals: {},
		route: { id: charakter ? '/api/runden/[id]/[charakter]' : '/api/runden/[id]' },
		cookies: { get: () => (konto ? erstelleToken(konto) : undefined) }
	};
	const { GET } = charakter ? einzeln : liste;
	const antwort: Response = await handle({ event, resolve: (e: unknown) => (GET as Function)(e) } as never);
	const text = await antwort.text();
	return { status: antwort.status, text, daten: text ? JSON.parse(text) : null };
}

test('Sicht des GM: ohne Freigabe fehlen Notizen und Geschichte ganz', () => {
	const s = sichtFuerGm(borin);
	assert.deepEqual(s.notizen?.map((n) => n.id), ['c']);
	assert.ok(!('geschichte' in s));
	assert.equal(borin.notizen?.length, 3);
	const privat = sichtFuerGm({ ...borin, notizen: borin.notizen!.slice(0, 2) });
	assert.ok(!('notizen' in privat));
	assert.equal(sichtFuerGm({ ...borin, geschichte: { text: 'x', fuerGm: true } }).geschichte?.text, 'x');
	const { notizen: _n, geschichte: _g, ...rest } = borin;
	assert.deepEqual(sichtFuerGm(rest), rest);
});

test('Kurzfassung: TP, Konzentration und Todesrettung nach den Regeln', () => {
	const k = kurzfassung({ ...borin, stand: { tp: 5, konzentration: 'Segnen', zustaende: ['Liegend'] } });
	assert.deepEqual([k.tp, k.tpMax, k.konzentration, k.zustaende, k.lage], [5, borin.tp.max, 'Segnen', ['Liegend'], 'wach']);
	const unten = kurzfassung({ ...borin, stand: { tp: 0, konzentration: 'Segnen', todeswuerfe: { erfolge: 1, fehlschlaege: 2 } } });
	assert.deepEqual([unten.lage, unten.konzentration, unten.todeswuerfe], ['stirbt', null, { erfolge: 1, fehlschlaege: 2 }]);
});

test('GM liest Übersicht und Bogen, Privates verlässt den Server nicht', async () => {
	const u = await frage(gero);
	assert.equal(u.status, 200);
	assert.deepEqual(u.daten.charaktere.map((c: { id: string; spieler: string }) => [c.id, c.spieler]), [[id, 'Mia']]);
	assert.equal(u.daten.spieler, 1);
	const b = await frage(gero, id);
	assert.equal(b.status, 200);
	assert.equal(b.daten.spieler, 'Mia');
	assert.deepEqual(b.daten.dokument, sichtFuerGm(borin));
	const seite = JSON.stringify([R.mitglieder(runde), R.uebersichtFuerGm(runde, gero.id), R.portraits(runde, gero.id), R.bogenFuerGm(runde, gero.id, id)]);
	for (const text of [u.text, b.text, seite]) assert.doesNotMatch(text, /GEHEIM/);
	assert.ok(!u.text.includes(BILD));
	assert.deepEqual(R.portraits(runde, gero.id), { [id]: BILD });
});

test('Bogen kommt nur neu, wenn sich etwas geändert hat', async () => {
	const { rev } = (await frage(gero, id)).daten;
	assert.equal((await frage(gero, id, `?rev=${rev}`)).status, 204);
	assert.equal(C.speichere(mia.id, id, { ...borin, stand: { tp: 1 } }, rev).art, 'ok');
	const neu = await frage(gero, id, `?rev=${rev}`);
	assert.equal(neu.status, 200);
	assert.equal(neu.daten.dokument.stand.tp, 1);
	assert.equal((await frage(gero)).daten.charaktere[0].tp, 1);
});

test('niemand sonst liest mit: Admin, Mitspieler, anderer GM, Abgemeldete', async () => {
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), tom.id);
	const andererGm = K.legeKontoAn('Gwen', 'gm', 'x');
	const ihre = R.legeRundeAn(andererGm.id, 'Andere');
	for (const k of [ada, mia, tom, andererGm]) {
		assert.equal((await frage(k)).status, 404, k.name);
		assert.equal((await frage(k, id)).status, 404, k.name);
		assert.deepEqual(R.portraits(runde, k.id), {});
	}
	// über die eigene Runde kommt man nicht an Charaktere aus einer anderen
	assert.equal((await frage(andererGm, id, '', ihre)).status, 404);
	assert.equal((await frage(null)).status, 401);
	assert.equal(R.rundeFuer(runde, ada.id), undefined);
	assert.equal(R.rundeFuer(runde, andererGm.id), undefined);
	assert.equal((await frage(gero, crypto.randomUUID())).status, 404);
	assert.equal((await frage(gero, undefined, '', NaN)).status, 404);
});

test('der GM kann den Charakter nicht ändern', () => {
	const { rev } = C.hole(mia.id, id)!;
	assert.equal(C.speichere(gero.id, id, borin, rev).art, 'fremd');
	assert.equal(C.hole(gero.id, id), undefined);
});

test('Mitspieler sehen nur Name, Volk und Klasse', () => {
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), tom.id);
	assert.deepEqual(R.mitglieder(runde), [
		{ id: mia.id, name: 'Mia', charaktere: [{ name: borin.name, volk: borin.volk, klassen: kurzfassung(borin).klassen }] },
		{ id: tom.id, name: 'Tom', charaktere: [] }
	]);
});

test('Einladung: neues Spielerkonto kommt gleich in die Runde, der Link gilt einmal', async () => {
	const token = E.ladeInRundeEin(gero.id, runde, 'Nia');
	assert.deepEqual([E.findeLink(token)?.runde, E.findeLink(token)?.ersteller], ['Die Freitagsrunde', 'Gero']);
	const nia = await E.loeseEin(token, 'Nia', PW);
	assert.equal(nia.rolle, 'spieler');
	assert.deepEqual(R.meineRunden(nia.id), [{ id: runde, name: 'Die Freitagsrunde', gm: 'Gero', spieler: 2, leite: false }]);
	assert.throws(() => E.trittBei(token, tom.id), abgelehnt(/ungültig/));
	await assert.rejects(E.loeseEin(token, 'Noch wer', PW), abgelehnt(/ungültig/));
	assert.equal(R.rundeFuer(runde, tom.id), undefined);
});

test('Einladung: GM selbst und wer schon dabei ist verbrauchen den Link nicht', () => {
	const token = E.ladeInRundeEin(gero.id, runde, '');
	assert.throws(() => E.trittBei(token, gero.id), abgelehnt(/leitest/));
	assert.throws(() => E.trittBei(token, mia.id), abgelehnt(/schon in dieser Runde/));
	assert.equal(E.trittBei(token, tom.id), runde);
});

test('Einladung: Links anderer Art führen nicht in eine Runde', () => {
	assert.throws(() => E.trittBei(E.ladeGmEin(ada.id, ''), tom.id), abgelehnt(/ungültig/));
	assert.throws(() => E.trittBei(E.erstelleReset(ada.id, mia.id), tom.id), abgelehnt(/ungültig/));
});

test('Einladung: widerrufen kann nur, wer sie verwaltet, und abgelaufene gelten nicht', (t) => {
	const token = E.ladeInRundeEin(gero.id, runde, 'Tom');
	const [offen] = E.offeneRundenLinks(runde);
	assert.equal(offen.notiz, 'Tom');
	assert.deepEqual(E.letzteLinks(), []);
	E.widerrufe(offen.id);
	E.widerrufe(offen.id, runde + 1);
	assert.ok(E.findeLink(token));
	E.widerrufe(offen.id, runde);
	assert.equal(E.findeLink(token), undefined);

	const gm = E.ladeGmEin(ada.id, '');
	E.widerrufe(E.findeLink(gm)!.id, runde);
	assert.ok(E.findeLink(gm));

	t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
	const alt = E.ladeInRundeEin(gero.id, runde, '');
	t.mock.timers.tick(7 * 86_400_000);
	assert.throws(() => E.trittBei(alt, tom.id), abgelehnt(/ungültig/));
	assert.deepEqual(E.offeneRundenLinks(runde), []);
});

test('anlegen und einladen dürfen nur GMs, die eigene Runde bleibt nach dem Zurückstufen lesbar', () => {
	assert.throws(() => R.legeRundeAn(mia.id, 'Meine'), abgelehnt(/nur GMs/));
	assert.throws(() => E.ladeInRundeEin(mia.id, runde, ''), abgelehnt(/leitest du nicht/));
	assert.throws(() => E.ladeInRundeEin(ada.id, runde, ''), abgelehnt(/leitest du nicht/));
	assert.ok(R.legeRundeAn(ada.id, 'Admin leitet auch'));
	const offen = E.ladeInRundeEin(gero.id, runde, '');
	K.setzeRolle(gero.id, 'spieler');
	assert.equal(E.findeLink(offen), undefined);
	assert.throws(() => E.ladeInRundeEin(gero.id, runde, ''), abgelehnt(/entzogen/));
	assert.throws(() => R.legeRundeAn(gero.id, 'Neu'), abgelehnt(/nur GMs/));
	assert.equal(R.uebersichtFuerGm(runde, gero.id)?.charaktere.length, 1);
});

test('Charakter: nur eigene, nur in Runden mit Mitgliedschaft, immer nur eine Runde', () => {
	const zweite = R.legeRundeAn(ada.id, 'Zweite');
	assert.throws(() => R.stelleHinein(zweite, mia.id, id), abgelehnt(/spielst du nicht mit/));
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), tom.id);
	assert.throws(() => R.stelleHinein(runde, tom.id, id), abgelehnt(/gibt es nicht/));
	R.nimmHeraus(runde, tom.id, id);
	assert.equal(R.uebersichtFuerGm(runde, gero.id)?.charaktere.length, 1);

	E.trittBei(E.ladeInRundeEin(ada.id, zweite, ''), mia.id);
	R.stelleHinein(zweite, mia.id, id);
	assert.deepEqual(R.uebersichtFuerGm(runde, gero.id)?.charaktere, []);
	assert.deepEqual(R.eigeneCharaktere(mia.id), [{ id, name: borin.name, runde_id: zweite, runde: 'Zweite' }]);
	R.nimmHeraus(zweite, mia.id, id);
	assert.deepEqual(R.uebersichtFuerGm(zweite, ada.id)?.charaktere, []);
});

test('verlassen oder entfernt: Der GM sieht die Charaktere sofort nicht mehr, der Spieler behält sie', async () => {
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), tom.id);
	assert.throws(() => R.entferne(runde, mia.id, tom.id), abgelehnt(/leitest du nicht/));
	R.entferne(runde, mia.id, mia.id);
	assert.equal((await frage(gero, id)).status, 404);
	assert.deepEqual((await frage(gero)).daten.charaktere, []);
	assert.deepEqual(C.hole(mia.id, id)?.dokument, borin);
	// Nach einer neuen Einladung kommt der Charakter nicht von selbst zurück
	E.trittBei(E.ladeInRundeEin(gero.id, runde, ''), mia.id);
	assert.equal((await frage(gero, id)).status, 404);
	R.entferne(runde, tom.id, gero.id);
	assert.equal(R.rundeFuer(runde, tom.id), undefined);
});

test('gelöschter Charakter verschwindet aus der Runde', async () => {
	C.speichere(mia.id, id, null, C.hole(mia.id, id)!.rev);
	assert.deepEqual((await frage(gero)).daten.charaktere, []);
	assert.equal((await frage(gero, id)).status, 404);
	assert.throws(() => R.stelleHinein(runde, mia.id, id), abgelehnt(/gibt es nicht/));
});

test('Runde umbenennen und löschen: nur der GM, die Charaktere bleiben', () => {
	assert.throws(() => R.benenneRunde(runde, mia.id, 'x'), abgelehnt(/leitest/));
	assert.throws(() => R.benenneRunde(runde, gero.id, ' '), abgelehnt(/einen Namen/));
	assert.throws(() => R.benenneRunde(runde, gero.id, 'x'.repeat(61)), abgelehnt(/höchstens 60/));
	R.benenneRunde(runde, gero.id, 'Neu');
	assert.equal(R.holeRunde(runde)?.name, 'Neu');
	const token = E.ladeInRundeEin(gero.id, runde, '');
	assert.throws(() => R.loescheRunde(runde, ada.id), abgelehnt(/leitest/));
	R.loescheRunde(runde, gero.id);
	assert.deepEqual([R.meineRunden(gero.id), R.meineRunden(mia.id)], [[], []]);
	assert.equal(E.findeLink(token), undefined);
	assert.deepEqual(R.eigeneCharaktere(mia.id), [{ id, name: borin.name, runde_id: null, runde: null }]);
});
