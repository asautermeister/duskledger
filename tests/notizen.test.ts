import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fuehreZusammen } from '#lib/abgleich.ts';
import { datumText, heute, istLeer, loescheNotiz, schreibeNotiz, sortiere, ueberschrift } from '#lib/notizen.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const ersatz = { titel: '', text: '', datum: '2026-02-01' };

test('Neueste Notiz zuerst, am selben Tag die zuletzt angelegte, ohne Datum am Ende', () => {
	const n = (titel: string, datum?: string) => ({ titel, text: '', datum });
	const l = [n('a', '2026-01-10'), n('ohne'), n('b', '2026-01-17'), n('c', '2026-01-17')];
	assert.deepEqual(sortiere(l).map((x) => x.titel), ['c', 'b', 'a', 'ohne']);
});

test('Schreiben ändert nur die genannten Felder, eine neue Notiz ist privat', () => {
	const c = schreibeNotiz(borin, 'n1', { text: 'Neu' }, ersatz);
	assert.deepEqual(c.notizen?.[0], { ...borin.notizen![0], text: 'Neu' });
	assert.equal(c.notizen?.[1], borin.notizen![1]);
	const neu = schreibeNotiz(borin, 'n3', { text: 'Dritte' }, ersatz).notizen!;
	assert.deepEqual(neu[2], { id: 'n3', titel: '', text: 'Dritte', datum: '2026-02-01' });
});

test('Löschen trifft nur die eine Notiz', () => {
	assert.deepEqual(loescheNotiz(borin, 'n1').notizen, [borin.notizen![1]]);
	assert.equal(loescheNotiz(borin, 'gibt es nicht'), borin);
});

test('Zwei Geräte ändern verschiedene Felder derselben Notiz', () => {
	const hier = schreibeNotiz(borin, 'n2', { text: 'Er lügt.' }, ersatz);
	const dort = schreibeNotiz(borin, 'n2', { titel: 'Der Händler' }, ersatz);
	const { charakter, konflikte } = fuehreZusammen(borin, hier, dort);
	assert.deepEqual(konflikte, []);
	assert.deepEqual(charakter.notizen?.[1], { ...borin.notizen![1], titel: 'Der Händler', text: 'Er lügt.' });
});

test('Datum und Überschrift', () => {
	assert.equal(heute(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
	assert.equal(datumText('2026-01-05'), '5.1.2026');
	assert.equal(datumText('Herbst'), 'Herbst');
	assert.equal(datumText(undefined), '');
	assert.equal(ueberschrift({ titel: ' ', text: 'Erste Zeile\nZweite' }), 'Erste Zeile');
	assert.equal(ueberschrift({ titel: '', text: 'x'.repeat(80) }).length, 60);
	assert.ok(istLeer({ titel: ' ', text: '\n' }));
});
