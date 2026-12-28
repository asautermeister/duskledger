import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leseCharakter, pruefeCharakter } from '#lib/charakter.ts';
import { lade, lies } from './hilfe.ts';

const mira = () => lies('beispiele/mira.json');

function fehler(aenderung: object) {
	const p = pruefeCharakter({ ...mira(), ...aenderung });
	assert.ok(!p.ok, 'sollte abgelehnt werden');
	return p.fehler;
}

test('Zahl bei tp wird zu { max }', () => assert.deepEqual(lade('beispiele/mira.json').tp, { max: 28 }));

test('vollständiges Beispiel bleibt beim Import unverändert', () => {
	assert.deepEqual(lade('beispiele/borin.json'), lies('beispiele/borin.json'));
	const p = pruefeCharakter(lies('beispiele/borin.json'));
	assert.deepEqual(p.ok && p.hinweise, []);
});

test('unbekannte Felder werden verworfen und genannt, die Eingabe bleibt gleich', () => {
	const eingabe = { ...mira(), haustier: 'Wolf', tp: { max: 28, jetzt: 3 }, fertigkeiten: { Kochen: 'geuebt', Athletik: 'geuebt' } };
	eingabe.angriffe[0].magisch = true;
	const vorher = structuredClone(eingabe);
	const p = pruefeCharakter(eingabe);
	assert.ok(p.ok);
	assert.deepEqual(p.verworfen.sort(), ['angriffe, 1. Eintrag, magisch', 'fertigkeiten, Kochen', 'haustier', 'tp, jetzt']);
	assert.deepEqual(p.charakter.fertigkeiten, { Athletik: 'geuebt' });
	assert.ok(!('haustier' in p.charakter));
	assert.deepEqual(eingabe, vorher);
});

test('Fehler nennen Feld und Grund auf Deutsch', () => {
	assert.deepEqual(fehler({ name: undefined }), ['name: fehlt']);
	assert.deepEqual(fehler({ name: '' }), ['name: darf nicht leer sein']);
	assert.deepEqual(fehler({ name: 'x'.repeat(81) }), ['name: darf höchstens 80 Zeichen haben']);
	assert.deepEqual(fehler({ klassen: [] }), ['klassen: braucht mindestens 1 Eintrag']);
	assert.deepEqual(fehler({ klassen: [{ klasse: 'Barde', stufe: 21 }] }), ['klassen, 1. Eintrag, stufe: darf höchstens 20 sein']);
	assert.deepEqual(fehler({ klassen: [{ klasse: 'Barde', stufe: 1.5 }] }), ['klassen, 1. Eintrag, stufe: muss eine ganze Zahl sein']);
	assert.deepEqual(fehler({ klassen: [{ klasse: 'Barde', stufe: 1, trefferwuerfel: 7 }] }), [
		'klassen, 1. Eintrag, trefferwuerfel: muss einer dieser Werte sein: 6, 8, 10, 12'
	]);
	assert.deepEqual(fehler({ tp: 0 }), ['tp, max: muss mindestens 1 sein']);
	assert.deepEqual(fehler({ tp: undefined }), ['tp: fehlt']);
	assert.deepEqual(fehler({ rk: '15' }), ['rk: muss eine ganze Zahl sein']);
	assert.deepEqual(fehler({ volk: 3 }), ['volk: muss ein Text sein']);
	assert.deepEqual(fehler({ alleskoenner: 'ja' }), ['alleskoenner: muss true oder false sein']);
	assert.deepEqual(fehler({ sprachen: 'Elfisch' }), ['sprachen: muss eine Liste [ … ] sein']);
	assert.deepEqual(fehler({ rettungswuerfe: ['STR', 'STR'] }), ['rettungswuerfe: enthält einen Eintrag doppelt']);
	assert.deepEqual(fehler({ angriffe: [{ name: 'Bogen', bonus: 5, schaden: '1d8 + 3' }] }), [
		'angriffe, 1. Eintrag, schaden: muss so aussehen: 1W8+3'
	]);
	assert.deepEqual(fehler({ portrait: 'https://example.org/bild.png' }), [
		'portrait: muss ein eingebettetes Bild sein (JPEG, PNG oder WebP)'
	]);
});

test('alle Fehler auf einmal', () => assert.equal(fehler({ name: '', rk: 'x', volk: 1 }).length, 3));

test('falsches oder fehlendes Format', () => {
	assert.deepEqual(fehler({ format: 'charakter-v2' }), ['format: unbekannt, erwartet wird „charakter-v1“']);
	assert.deepEqual(fehler({ format: undefined }), ['format: fehlt, erwartet wird „charakter-v1“']);
	for (const x of [null, 3, 'x', []]) assert.equal(pruefeCharakter(x).ok, false);
});

test('Hinweise auf wahrscheinliche Versehen', () => {
	const p = pruefeCharakter({
		...mira(),
		klassen: [{ klasse: 'Barde', stufe: 15 }, { klasse: 'Barde', stufe: 6 }],
		ressourcen: [{ name: 'Mut', max: 1, erholung: 'lang' }, { name: 'Mut', max: 2, erholung: 'kurz' }],
		trefferZusatz: [{ name: 'Funke', schaden: '1W6', kostet: 'Zorn' }]
	});
	assert.ok(p.ok);
	assert.equal(p.hinweise.length, 4);
	assert.match(p.hinweise.join(), /„Funke“ kostet „Zorn“/);
});

test('Text aus dem Chat: roh, als Codeblock, mit Text drumherum', () => {
	const json = JSON.stringify(mira(), null, 2);
	for (const t of [json, `\uFEFF${json}\n`, '```json\n' + json + '\n```', 'Hier ist Mira:\r\n\r\n```json\r\n' + json + '\r\n```\r\nViel Spaß!']) {
		const p = leseCharakter(t);
		assert.ok(p.ok, p.ok ? '' : p.fehler.join());
		assert.equal(p.charakter.name, 'Mira Tannhauch');
	}
});

test('Codezeichen in einer Notiz stören rohes JSON nicht', () => {
	const p = leseCharakter(JSON.stringify({ ...mira(), aussehen: '```\n{}\n```' }));
	assert.ok(p.ok);
});

test('leerer und abgeschnittener Text', () => {
	assert.deepEqual(leseCharakter('  '), { ok: false, fehler: ['Es ist kein Text da.'] });
	const p = leseCharakter(JSON.stringify(mira()).slice(0, -20));
	assert.ok(!p.ok);
	assert.match(p.fehler[0], /kein gültiges JSON/);
});
