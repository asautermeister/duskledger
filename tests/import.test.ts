import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leseCharakter } from '#lib/charakter.ts';
import { aktualisiere, alsText, dateiname, entfaellt, klassenText } from '#lib/import.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
/** Borin nach einem Stufenaufstieg, wie ihn der Chat liefert: ohne Porträt, Notizen und Spielstand */
const { portrait: _p, notizen: _n, stand: _s, ...ohne } = borin;
const aufgestiegen = { ...ohne, tp: { max: 55 }, klassen: [{ ...borin.klassen[0], stufe: 4 }, borin.klassen[1]] };

test('Export lässt sich unverändert wieder importieren', () => {
	const p = leseCharakter(alsText(borin));
	assert.ok(p.ok);
	assert.deepEqual(p.charakter, borin);
});

test('Aktualisieren behält Porträt, Notizen und Spielstand', () => {
	const c = aktualisiere(borin, aufgestiegen);
	assert.equal(klassenText(c), 'Kämpfer 4, Hexenmeister 2');
	assert.equal(c.portrait, borin.portrait);
	assert.deepEqual(c.notizen, borin.notizen);
	// 31 von 47 werden 39 von 55
	assert.deepEqual(c.stand, { ...borin.stand, tp: 39 });
	assert.deepEqual(entfaellt(borin, c), []);
});

test('Aktualisieren: TP bei 0, voll und bei weniger Maximum', () => {
	const tp = (alt: number | undefined, max: number) => aktualisiere({ ...borin, stand: { tp: alt } }, { ...ohne, tp: { max } }).stand?.tp;
	assert.equal(tp(0, 55), 0);
	assert.equal(tp(47, 55), 55);
	assert.equal(tp(undefined, 55), undefined);
	assert.equal(tp(47, 40), 40);
	assert.equal(tp(20, 40), 20);
});

test('Aktualisieren: eigener Spielstand im Import gilt', () => {
	assert.deepEqual(aktualisiere(borin, { ...aufgestiegen, stand: { tp: 3 } }).stand, { tp: 3 });
});

test('Aktualisieren: Notizen gehen nie verloren und verdoppeln sich nicht', () => {
	const [a, b] = borin.notizen!;
	const geaendert = { ...a, text: 'neu' };
	const frisch = { titel: 'Frisch', text: 'ohne Kennung' };
	const c = aktualisiere(borin, { ...aufgestiegen, notizen: [geaendert, frisch, { titel: b.titel, text: b.text }] });
	assert.deepEqual(c.notizen, [geaendert, b, frisch]);
});

test('Aktualisieren: Handschrift bleibt, auch wenn der Chat sie weglässt', () => {
	const [a, b] = borin.notizen!;
	const alt = { ...borin, notizen: [{ ...a, striche: ['AAD'] }, b] };
	assert.deepEqual(aktualisiere(alt, { ...aufgestiegen, notizen: [{ ...a, text: 'neu' }] }).notizen, [{ ...a, text: 'neu', striche: ['AAD'] }, b]);
	// Zwei Stiftnotizen ohne Titel und Text sind verschieden
	const nurStift = (s: string) => ({ titel: '', text: '', striche: [s] });
	const zwei = { ...borin, notizen: [nurStift('AAD')] };
	assert.equal(aktualisiere(zwei, { ...aufgestiegen, notizen: [nurStift('AAD'), nurStift('CCD')] }).notizen?.length, 2);
});

test('Was im Import fehlt, wird genannt', () => {
	const { geschichte: _g, sprachen: _sp, ...weniger } = aufgestiegen;
	assert.deepEqual(entfaellt(borin, aktualisiere(borin, weniger)).sort(), ['geschichte', 'sprachen']);
});

test('Dateiname', () => {
	const name = (n: string) => dateiname({ ...borin, name: n });
	assert.equal(name('Borin Aschenhall'), 'borin-aschenhall.json');
	assert.equal(name('Änne „die Süße“ Lefèvre'), 'aenne-die-suesse-lefevre.json');
	assert.equal(name('龍'), 'charakter.json');
});
