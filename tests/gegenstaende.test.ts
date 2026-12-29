import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fuehreZusammen } from '#lib/abgleich.ts';
import { alsEntwurf, pruefeEntwurf, pruefeGegenstand, uebernimm } from '#lib/bearbeiten.ts';
import type { Ausruestung } from '#lib/charakter.ts';
import * as G from '#lib/gegenstaende.ts';
import { kurzfassung } from '#lib/runde.ts';
import { berechne, trefferwuerfelWurf } from '#lib/werte.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const umhang: Ausruestung = { name: 'Elfenumhang', angelegt: true, einstimmung: true, eingestimmt: true, wirkung: { vorteil: ['Heimlichkeit'] } };
const ring: Ausruestung = { name: 'Schutzring', angelegt: true, einstimmung: true, eingestimmt: true, wirkung: { rk: 1, rettungswuerfe: 1 } };
const mit = (...ausruestung: Ausruestung[]) => ({ ...borin, ausruestung });

test('Boni zählen zu RK, Rettungswürfen, Initiative, Fertigkeiten und Zaubern dazu', () => {
	const vorher = berechne(mit());
	const w = berechne(mit(ring, { name: 'Allerlei', angelegt: true, wirkung: { initiative: 2, zauberSg: 1, zauberangriff: 2, fertigkeiten: { Wahrnehmung: 5 } } }));
	assert.equal(w.rk, 19);
	assert.equal(w.rettungswuerfe.STR, vorher.rettungswuerfe.STR + 1);
	assert.equal(w.rettungswuerfe.INT, vorher.rettungswuerfe.INT + 1);
	assert.equal(w.initiative, vorher.initiative + 2);
	assert.equal(w.zauberSg, vorher.zauberSg! + 1);
	assert.equal(w.zauberangriff, vorher.zauberangriff! + 2);
	assert.equal(w.passiveWahrnehmung, vorher.passiveWahrnehmung + 5);
	assert.equal(kurzfassung(mit(ring)).rk, 19);
	assert.equal(berechne({ ...mit(ring), rk: undefined }).rk, null);
});

test('Abgelegt oder nicht eingestimmt wirkt nichts', () => {
	for (const teil of [{ angelegt: false }, { angelegt: undefined }, { eingestimmt: false }]) {
		const c = mit({ ...ring, ...teil });
		assert.equal(berechne(c).rk, 18);
		assert.deepEqual(berechne(c).rettungswuerfe, berechne(mit()).rettungswuerfe);
	}
	assert.equal(berechne(mit({ name: 'Schild +1', angelegt: true, wirkung: { rk: 1 } })).rk, 19);
});

test('Vorteil nennt die Herkunft und ändert keine Zahl', () => {
	const w = berechne(mit(umhang));
	assert.deepEqual(w.vorteile, { Heimlichkeit: ['Elfenumhang'] });
	assert.deepEqual(w.fertigkeiten, berechne(mit()).fertigkeiten);
	assert.deepEqual(berechne(mit({ ...umhang, angelegt: false })).vorteile, {});
});

test('Attribut wird angehoben, aber nie gesenkt', () => {
	const amulett = (KON: number): Ausruestung => ({ name: 'Amulett', angelegt: true, wirkung: { attribute: { KON } } });
	const c = mit(amulett(19));
	assert.equal(berechne(c).attribute.KON, 19);
	assert.equal(berechne(c).rettungswuerfe.KON, 7);
	assert.equal(trefferwuerfelWurf(c, { Kämpfer: 2 }), '2W10+8');
	assert.equal(berechne(mit(amulett(12))).attribute.KON, 14);
	assert.equal(c.attribute.KON, 14);
});

test('Wirkung in Worten', () => {
	assert.equal(G.wirkungText(ring.wirkung), 'RK +1, Rettungswürfe +1');
	assert.equal(G.wirkungText({ rk: -1, fertigkeiten: { Heimlichkeit: 5 }, attribute: { STR: 19 }, vorteil: ['Heimlichkeit', 'Täuschen'] }), 'RK −1, Heimlichkeit +5, STR mindestens 19, Vorteil auf Heimlichkeit, Täuschen');
	assert.equal(G.wirkungText(undefined), '');
});

test('Anlegen, ändern und entfernen lässt den Rest in Ruhe', () => {
	const dazu = pruefeGegenstand(borin, umhang);
	assert.ok(dazu.ok);
	assert.deepEqual(dazu.charakter, { ...borin, ausruestung: [...borin.ausruestung!, umhang] });
	const geaendert = pruefeGegenstand(dazu.charakter, { ...umhang, angelegt: false }, 4);
	assert.ok(geaendert.ok);
	assert.equal(geaendert.charakter.ausruestung?.[4].angelegt, false);
	assert.deepEqual(G.entferneGegenstand(dazu.charakter, 4), borin);
	assert.ok(!('ausruestung' in G.entferneGegenstand(mit(umhang), 0)));
	assert.equal(G.eingestimmtAnzahl(dazu.charakter), 2);
});

test('Leere Felder der Wirkung fallen weg, Fehler nennen das Feld', () => {
	const leer = pruefeGegenstand(borin, { name: 'Seil', notiz: ' ', wirkung: { rk: undefined, vorteil: [], fertigkeiten: { Heimlichkeit: undefined } } });
	assert.ok(leer.ok);
	assert.deepEqual(leer.charakter.ausruestung?.at(-1), { name: 'Seil' });
	const falsch = pruefeGegenstand(borin, { name: '', wirkung: { rk: 'eins' as unknown as number, fertigkeiten: { Heimlichkeit: 'x' as unknown as number } } });
	assert.ok(!falsch.ok);
	assert.deepEqual(falsch.fehler, ['Name: fehlt', 'Wirkung, RK: muss eine ganze Zahl sein', 'Wirkung, Fertigkeiten, Heimlichkeit: muss eine ganze Zahl sein']);
});

test('Die Maske behält die Wirkung', () => {
	const c = mit(umhang, ring);
	const p = pruefeEntwurf(alsEntwurf(c), c);
	assert.ok(p.ok);
	assert.deepEqual(p.charakter, c);
});

test('Zwei Geräte: eins legt ab, das andere ergänzt die Wirkung', () => {
	const e = fuehreZusammen(mit(umhang), mit({ ...umhang, angelegt: false }), mit({ ...umhang, wirkung: { vorteil: ['Heimlichkeit', 'Akrobatik'] } }));
	assert.deepEqual(e.charakter.ausruestung, [{ ...umhang, angelegt: false, wirkung: { vorteil: ['Heimlichkeit', 'Akrobatik'] } }]);
	assert.deepEqual(e.konflikte, []);
	// Auf diesem Gerät neu angelegt, während woanders ein anderer Gegenstand dazukam
	assert.deepEqual(uebernimm(mit(), mit(umhang), mit(ring)).ausruestung?.map((a) => a.name).sort(), ['Elfenumhang', 'Schutzring']);
});
