import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fuehreZusammen } from '#lib/abgleich.ts';
import { pruefeCharakter } from '#lib/charakter.ts';
import { istLeer, schreibeNotiz, ueberschrift } from '#lib/notizen.ts';
import { sichtFuerGm } from '#lib/runde.ts';
import { ausschnitt, BREITE, dekodiere, kodiere, leseStrich, MAX_HOEHE, pfade, schreibhoehe, trifft, vereinfache, wendeAn, type Punkt } from '#lib/stift.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const ersatz = { titel: '', text: '', datum: '2026-02-01' };
const strich = (...p: Punkt[]) => kodiere(p);
const [a, b, d] = [strich([10, 10, 3], [40, 50, 4]), strich([500, 700, 3]), strich([0, 0, 0], [BREITE, MAX_HOEHE, 7])];

test('Ein Strich übersteht Kodieren und Lesen genau', () => {
	const punkte: Punkt[] = [[0, 0, 0], [15, 16, 7], [14, 0, 3], [BREITE, MAX_HOEHE, 1], [0, 0, 5]];
	assert.deepEqual(dekodiere(kodiere(punkte)), punkte);
	for (const s of [a, b, d]) assert.match(s, /^[A-Za-z0-9_-]+$/);
});

test('Nahe Punkte kosten drei Zeichen', () => {
	assert.equal(strich([0, 0, 3], [15, -0, 3], [0, 15, 3]).length, 9);
});

test('Ungültiges wird nur bis zum Fehler gelesen', () => {
	assert.deepEqual(dekodiere(`${b}!`), [[500, 700, 3]]);
	assert.deepEqual(dekodiere('________________'), []);
	assert.deepEqual(dekodiere(strich([BREITE + 1, 0, 3])), []);
	assert.deepEqual(dekodiere(strich([0, MAX_HOEHE + 1, 3])), []);
	assert.deepEqual(dekodiere(a.slice(0, -1)), [[10, 10, 3]]);
});

test('Vereinfachen lässt Überflüssiges weg und bleibt nah an der Linie', () => {
	const kreis: Punkt[] = Array.from({ length: 200 }, (_, i) => {
		const w = (i / 199) * 2 * Math.PI;
		return [Math.round(500 + 60 * Math.cos(w)), Math.round(500 + 60 * Math.sin(w)), 3];
	});
	const wenig = vereinfache(kreis);
	assert.ok(wenig.length < 60, `${wenig.length} Punkte`);
	assert.deepEqual([wenig[0], wenig.at(-1)], [kreis[0], kreis.at(-1)]);
	const s = leseStrich(kodiere(wenig));
	assert.ok(kreis.every(([x, y]) => trifft(s, x, y, 1.5)));
	// Gerade Linie, aber mit Druck in der Mitte
	assert.equal(vereinfache([[0, 0, 1], [50, 0, 1], [100, 0, 1]]).length, 2);
	assert.equal(vereinfache([[0, 0, 1], [50, 0, 6], [100, 0, 1]]).length, 3);
});

test('Linienzüge wechseln mit dem Druck, ein Punkt bleibt sichtbar', () => {
	assert.deepEqual(pfade([[0, 0, 1], [10, 0, 1], [20, 0, 2]]).map((p) => p.d), ['M0 0L10 0', 'M10 0L20 0']);
	assert.equal(pfade([[5, 6, 3]])[0].d, 'M5 6l0 0');
	assert.deepEqual(pfade([]), []);
});

test('Der Radierer trifft auch zwischen zwei Punkten', () => {
	const s = leseStrich(strich([0, 100, 3], [1000, 100, 3]));
	assert.ok(trifft(s, 500, 120, 25));
	assert.ok(!trifft(s, 500, 130, 25));
	assert.ok(!trifft(s, 1030, 100, 25));
});

test('Die Seite wächst mit und bleibt begrenzt', () => {
	assert.deepEqual(ausschnitt([]), { oben: 0, unten: 0 });
	assert.deepEqual(ausschnitt([a, b, '!']), { oben: 10, unten: 700 });
	assert.equal(schreibhoehe([]), 1400);
	assert.equal(schreibhoehe([strich([0, 1350, 3])]), 1900);
	assert.equal(schreibhoehe([d]), MAX_HOEHE);
});

test('Nur Handschrift ist auch eine Notiz, alles Radierte nicht mehr', () => {
	const n = schreibeNotiz(borin, 'neu', {}, ersatz, new Map([[a, true]])).notizen!.at(-1)!;
	assert.deepEqual(n, { ...ersatz, id: 'neu', striche: [a] });
	assert.equal(istLeer(n), false);
	assert.equal(ueberschrift(n), 'Handschrift');
	const leer = schreibeNotiz({ ...borin, notizen: [n] }, 'neu', {}, ersatz, new Map([[a, false]])).notizen![0];
	assert.ok(!('striche' in leer));
	assert.ok(istLeer(leer));
	assert.deepEqual(wendeAn([a], new Map([[a, true], [b, true]])), [a, b]);
});

test('Zwei Geräte schreiben und radieren auf derselben Seite', () => {
	const basis = schreibeNotiz(borin, 'n2', {}, ersatz, new Map([[a, true], [b, true]]));
	const hier = schreibeNotiz(basis, 'n2', {}, ersatz, new Map([[a, false]]));
	const dort = schreibeNotiz(basis, 'n2', { titel: 'Karte' }, ersatz, new Map([[d, true]]));
	const { charakter, konflikte } = fuehreZusammen(basis, hier, dort);
	assert.deepEqual(konflikte, []);
	assert.deepEqual(charakter.notizen![1], { ...borin.notizen![1], titel: 'Karte', striche: [b, d] });
});

test('Der GM bekommt Handschrift nur mit Freigabe', () => {
	const c = schreibeNotiz(schreibeNotiz(borin, 'n1', {}, ersatz, new Map([[a, true]])), 'n2', {}, ersatz, new Map([[b, true]]));
	assert.deepEqual(sichtFuerGm(c).notizen, [{ ...borin.notizen![0], striche: [a] }]);
	assert.ok(!JSON.stringify(sichtFuerGm(c)).includes(b));
});

test('Das Format nimmt Striche an und lehnt fremde Zeichen ab', () => {
	const mit = (s: string) => pruefeCharakter({ ...borin, notizen: [{ titel: '', text: '', striche: [s] }] });
	assert.ok(mit(a).ok);
	const p = mit('<svg>');
	assert.deepEqual(p.ok ? [] : p.fehler, ['notizen, 1. Eintrag, striche, 1. Eintrag: ist kein gültiger Strich']);
});
