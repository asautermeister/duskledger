import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';

// Vor dem ersten Zugriff setzen, geöffnet wird die Datenbank erst dann
const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'duskledger-'));
process.env.DATA_DIR = ordner;
delete process.env.SESSION_SECRET;
const { db } = await import('#lib/server/db.ts');
const K = await import('#lib/server/konten.ts');
const E = await import('#lib/server/einladungen.ts');
const { legeAdminAn, brauchtEinrichtung, codeStimmt, einrichtungsCode } = await import('#lib/server/einrichtung.ts');
const { erstelleToken, kontoZuToken, sicheresZiel } = await import('#lib/server/sitzung.ts');
const { limit } = await import('#lib/server/limit.ts');
const { meldeAnMitLimit } = await import('#lib/server/anmeldung.ts');
const { hashePasswort, passwortFehler, pruefePasswort } = await import('#lib/server/passwort.ts');

after(() => {
	db().close();
	fs.rmSync(ordner, { recursive: true });
});

const PW = 'ein gutes Passwort';
const abgelehnt = (muster: RegExp) => (e: unknown) => e instanceof K.Abgelehnt && muster.test(e.message);
const UNGUELTIG = /ungültig, abgelaufen oder schon benutzt/;

let admin: Awaited<ReturnType<typeof legeAdminAn>>;
beforeEach(async () => {
	db().exec('DELETE FROM invites; DELETE FROM persons');
	admin = await legeAdminAn('Ada', PW);
});
const neuerGm = (name = 'Gero') => E.loeseEin(E.ladeGmEin(admin.id, ''), name, PW);

test('Einrichtung: Code, dann genau ein Admin, auch bei gleichzeitigen Versuchen', async () => {
	assert.ok(codeStimmt(einrichtungsCode().toLowerCase().replaceAll('-', ' ')));
	assert.ok(!codeStimmt(''));
	assert.ok(!codeStimmt('AAAA-AAAA-AAAA'));
	db().exec('DELETE FROM persons');
	const e = await Promise.allSettled([legeAdminAn('Eins', PW), legeAdminAn('Zwei', PW)]);
	assert.deepEqual(e.map((x) => x.status).sort(), ['fulfilled', 'rejected']);
	assert.deepEqual(K.alleKonten().map((k) => k.rolle), ['admin']);
	assert.equal(brauchtEinrichtung(), false);
});

test('Passwort: Hash, Regeln, Umlaute in beiden Schreibweisen', async () => {
	const hash = await hashePasswort('Drache\u00e4');
	assert.ok(await pruefePasswort('Drachea\u0308', hash));
	assert.ok(!(await pruefePasswort('Drache', hash)));
	assert.ok(!(await pruefePasswort('', null)));
	assert.match(passwortFehler('kurz', 'kurz')!, /mindestens 8/);
	assert.match(passwortFehler('x'.repeat(201), '')!, /höchstens 200/);
	assert.match(passwortFehler(PW, 'anders')!, /nicht überein/);
	assert.equal(passwortFehler(PW, PW), null);
});

test('Anmelden: gleiche Meldung für falschen Namen und falsches Passwort', async () => {
	assert.equal((await K.meldeAn('  aDA ', PW)).id, admin.id);
	await assert.rejects(K.meldeAn('Ada', 'falsch'), abgelehnt(/^Name oder Passwort stimmt nicht/));
	await assert.rejects(K.meldeAn('Niemand', PW), abgelehnt(/^Name oder Passwort stimmt nicht/));
});

test('Anmelden: nach 5 Fehlversuchen gesperrt, auch gleichzeitig, aber nur für diesen Namen', async () => {
	const versuche = await Promise.allSettled(Array.from({ length: 8 }, () => meldeAnMitLimit('1.1.1.1', 'Ada', 'falsch')));
	const texte = versuche.map((v) => (v as PromiseRejectedResult).reason.message as string);
	assert.equal(texte.filter((t) => /Zu viele/.test(t)).length, 3);
	await assert.rejects(meldeAnMitLimit('1.1.1.1', 'ada', PW), abgelehnt(/Zu viele/));
	await neuerGm();
	assert.ok(await meldeAnMitLimit('1.1.1.1', 'Gero', PW));
	assert.ok(await meldeAnMitLimit('2.2.2.2', 'Ada', PW));
});

test('Limit: Fenster läuft ab, Erfolge zählen nicht', (t) => {
	t.mock.timers.enable({ apis: ['Date'], now: 1000 });
	const l = limit(2);
	assert.deepEqual([l.nimm('a'), l.nimm('a'), l.nimm('a'), l.nimm('b')], [true, true, false, true]);
	l.gibZurueck('a');
	assert.ok(l.nimm('a'));
	assert.ok(!l.nimm('a'));
	t.mock.timers.tick(15 * 60_000);
	assert.ok(l.nimm('a'));
});

test('GM-Einladung: legt ein GM-Konto an und gilt einmal', async () => {
	const token = E.ladeGmEin(admin.id, 'Gero');
	assert.equal(E.findeLink(token)?.ersteller, 'Ada');
	const gm = await E.loeseEin(token, ' Gero  der Große ', PW);
	assert.equal(gm.rolle, 'gm');
	assert.equal(gm.name, 'Gero der Große');
	assert.equal(E.findeLink(token), undefined);
	await assert.rejects(E.loeseEin(token, 'Zweiter', PW), abgelehnt(UNGUELTIG));
	assert.equal(E.letzteLinks()[0].stand, 'benutzt');
});

test('GM-Einladung: zwei gleichzeitig, nur einer kommt hinein', async () => {
	const token = E.ladeGmEin(admin.id, '');
	const e = await Promise.allSettled([E.loeseEin(token, 'Eins', PW), E.loeseEin(token, 'Zwei', PW)]);
	assert.deepEqual(e.map((x) => x.status).sort(), ['fulfilled', 'rejected']);
	assert.equal(K.alleKonten().length, 2);
});

test('Einladung: vergebener oder leerer Name verbraucht den Link nicht', async () => {
	const token = E.ladeGmEin(admin.id, '');
	await assert.rejects(E.loeseEin(token, 'ADA', PW), abgelehnt(/schon vergeben/));
	await assert.rejects(E.loeseEin(token, '   ', PW), abgelehnt(/einen Namen/));
	await assert.rejects(E.loeseEin(token, 'x'.repeat(41), PW), abgelehnt(/höchstens 40/));
	assert.ok(await E.loeseEin(token, 'Änne', PW));
	assert.ok(K.findeKonto('änne'));
});

test('Links laufen ab und lassen sich widerrufen', async (t) => {
	t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
	const gm = await neuerGm();
	const einladung = E.ladeGmEin(admin.id, '');
	const reset = E.erstelleReset(admin.id, gm.id);
	t.mock.timers.tick(2 * 86_400_000);
	assert.equal(E.findeLink(reset), undefined);
	await assert.rejects(E.loeseEin(reset, '', PW), abgelehnt(UNGUELTIG));
	t.mock.timers.tick(5 * 86_400_000 - 1);
	assert.ok(E.findeLink(einladung));
	t.mock.timers.tick(1);
	assert.equal(E.findeLink(einladung), undefined);

	const weg = E.ladeGmEin(admin.id, '');
	E.widerrufe(E.findeLink(weg)!.id);
	await assert.rejects(E.loeseEin(weg, 'X', PW), abgelehnt(UNGUELTIG));
	assert.deepEqual(E.letzteLinks().map((l) => l.stand), ['widerrufen', 'abgelaufen', 'abgelaufen', 'benutzt']);
});

test('in der Datenbank steht nur der Hash des Links', () => {
	const token = E.ladeGmEin(admin.id, '');
	const zeile = db().prepare('SELECT * FROM invites').get() as Record<string, unknown>;
	assert.ok(!Object.values(zeile).includes(token));
	assert.equal(zeile.token_hash, crypto.createHash('sha256').update(token).digest('hex'));
});

test('Reset: neues Passwort, alte Sitzungen und ältere Links ungültig, Rolle und Name bleiben', async () => {
	const gm = await neuerGm();
	const sitzung = erstelleToken(gm);
	assert.equal(kontoZuToken(sitzung)?.id, gm.id);
	const alt = E.erstelleReset(admin.id, gm.id);
	const token = E.erstelleReset(admin.id, gm.id);
	assert.equal(E.findeLink(alt), undefined);
	const danach = await E.loeseEin(token, 'Anderer Name', 'ganz neues Passwort');
	assert.deepEqual([danach.id, danach.name, danach.rolle], [gm.id, 'Gero', 'gm']);
	assert.equal(kontoZuToken(sitzung), null);
	await assert.rejects(K.meldeAn('Gero', PW), K.Abgelehnt);
	assert.ok(await K.meldeAn('Gero', 'ganz neues Passwort'));
});

test('Reset vom Server für den Admin', async () => {
	const token = E.erstelleReset(null, admin.id);
	assert.equal((await E.loeseEin(token, '', 'wieder drin im Haus')).rolle, 'admin');
});

test('Sperren: sofort abgemeldet, kein Login, Links für und von diesem Konto ungültig', async () => {
	const gm = await neuerGm();
	const sitzung = erstelleToken(gm);
	const reset = E.erstelleReset(admin.id, gm.id);
	const eigene = E.ladeGmEin(gm.id, '');
	K.setzeGesperrt(gm.id, true);
	assert.equal(kontoZuToken(sitzung), null);
	await assert.rejects(K.meldeAn('Gero', PW), abgelehnt(/gesperrt/));
	await assert.rejects(K.meldeAn('Gero', 'falsch'), abgelehnt(/^Name oder Passwort/));
	assert.equal(E.findeLink(reset), undefined);
	assert.equal(E.findeLink(eigene), undefined);
	assert.throws(() => E.erstelleReset(admin.id, gm.id), abgelehnt(/gesperrt/));
	K.setzeGesperrt(gm.id, false);
	assert.ok(await K.meldeAn('Gero', PW));
	assert.equal(kontoZuToken(sitzung), null);
});

test('Rollen: GM ernennen und zurück, das Admin-Konto bleibt geschützt', async () => {
	const gm = await neuerGm();
	K.setzeRolle(gm.id, 'spieler');
	assert.equal(K.holeKonto(gm.id)?.rolle, 'spieler');
	K.setzeRolle(gm.id, 'gm');
	assert.throws(() => K.setzeRolle(admin.id, 'gm'), abgelehnt(/Admin-Konto/));
	assert.throws(() => K.setzeGesperrt(admin.id, true), abgelehnt(/Admin-Konto/));
	assert.throws(() => K.setzeRolle(99999, 'gm'), abgelehnt(/gibt es nicht/));
});

test('Profil: Passwort nur mit dem bisherigen, Name eindeutig', async () => {
	const gm = await neuerGm();
	await assert.rejects(K.aenderePasswort(gm.id, 'falsch', 'neues Passwort'), abgelehnt(/bisherige/));
	assert.equal((await K.aenderePasswort(gm.id, PW, 'neues Passwort')).sitzungsversion, gm.sitzungsversion + 1);
	assert.throws(() => K.benenneUm(gm.id, 'ada'), abgelehnt(/vergeben/));
	K.benenneUm(gm.id, 'GERO');
	assert.equal(K.holeKonto(gm.id)?.name, 'GERO');
});

test('Sitzung: gefälscht, abgelaufen oder Unsinn zählt nicht', () => {
	const token = erstelleToken(admin);
	const [inhalt, signatur] = token.split('.');
	const fremd = Buffer.from(JSON.stringify({ id: admin.id, v: 99, seit: Date.now() })).toString('base64url');
	for (const t of [undefined, '', 'x', '.', `${inhalt}.`, `${fremd}.${signatur}`, `${inhalt}.${'ä'.repeat(43)}`]) assert.equal(kontoZuToken(t), null);
	assert.equal(kontoZuToken(erstelleToken(admin, Date.now() - 181 * 86_400_000)), null);
	assert.equal(kontoZuToken(token)?.id, admin.id);
	assert.equal(fs.statSync(path.join(ordner, 'session-secret')).mode & 0o777, 0o600);
});

test('Ziel nach der Anmeldung bleibt auf dieser Seite', () => {
	assert.equal(sicheresZiel('/profil?a=1'), '/profil?a=1');
	for (const z of [null, '', 'https://example.org', '//example.org', '/\\example.org', '/\t/example.org']) assert.equal(sicheresZiel(z), '/');
});
