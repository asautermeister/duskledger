import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KLASSENFARBEN, klassenfarbe } from '#lib/klassen.ts';

const lies = (datei: string) => readFileSync(new URL(`../src/${datei}`, import.meta.url), 'utf8');
const css = lies('app.css');
const klassenCss = lies('klassen.css');

function helligkeit(name: string, quelle: string) {
	const hex = quelle.match(new RegExp(`--${name}: #([0-9a-f]{6});`))?.[1];
	assert.ok(hex, `Farbe --${name} fehlt`);
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function kontrast(a: string, b: string, quelle = css) {
	const [dunkel, hell] = [helligkeit(a, quelle), helligkeit(b, quelle)].sort((x, y) => x - y);
	return (hell + 0.05) / (dunkel + 0.05);
}

// WCAG AA: 4,5 für Text, 3 für Flächen und Symbole
const TEXT = ['pergament', 'gedaempft', 'gold', 'lila-hell', 'glut-hell', 'heilung-hell'];
const FLAECHEN = ['lila', 'glut', 'heilung'];

for (const grund of ['mitternacht', 'violett']) {
	for (const farbe of TEXT) {
		test(`${farbe} ist auf ${grund} als Text lesbar`, () => assert.ok(kontrast(farbe, grund) >= 4.5));
	}
	for (const farbe of FLAECHEN) {
		test(`${farbe} hebt sich von ${grund} ab`, () => assert.ok(kontrast(farbe, grund) >= 3));
	}
}

for (const farbe of ['gold', ...FLAECHEN]) {
	test(`dunkle Schrift ist auf ${farbe} lesbar`, () => assert.ok(kontrast('mitternacht', farbe) >= 4.5));
}

for (const klasse of KLASSENFARBEN) {
	test(`Farben für ${klasse} sind lesbar`, () => {
		const regel = klassenCss.match(new RegExp(`\\[data-klasse='${klasse}'\\],\n:root:has\\(\\[data-bogenklasse='${klasse}'\\]\\) \\{([^}]*)\\}`))?.[1];
		assert.ok(regel, `${klasse} fehlt in klassen.css`);
		// Die Regel der Klasse steht vorn und gewinnt damit gegen app.css
		const quelle = regel + css;
		for (const grund of ['mitternacht', 'violett']) {
			for (const farbe of TEXT) assert.ok(kontrast(farbe, grund, quelle) >= 4.5, `${farbe} auf ${grund}`);
			for (const farbe of FLAECHEN) assert.ok(kontrast(farbe, grund, quelle) >= 3, `${farbe} auf ${grund}`);
		}
		assert.ok(kontrast('violett', 'mitternacht', quelle) >= 1.2, 'Fläche hebt sich vom Grund ab');
	});
}

const mit = (...klassen: [string, number][]) => klassenfarbe({ klassen: klassen.map(([klasse, stufe]) => ({ klasse, stufe })) });

test('Klasse wird in beiden Formen, auf Englisch und ohne Rücksicht auf Groß und Klein erkannt', () => {
	assert.equal(mit(['Waldläuferin', 3]), 'waldlaeufer');
	assert.equal(mit([' KÄMPFER ', 1]), 'kaempfer');
	assert.equal(mit(['Sorcerer', 1]), 'zauberer');
	assert.equal(mit(['Hexenmeisterin', 1]), 'hexenmeister');
	assert.equal(mit(['Magieschmied', 1]), undefined);
});

test('bei mehreren Klassen zählt die höchste Stufe, bei Gleichstand die erste', () => {
	assert.equal(mit(['Kämpfer', 2], ['Hexenmeister', 3]), 'hexenmeister');
	assert.equal(mit(['Schurke', 2], ['Barde', 2]), 'schurke');
	assert.equal(mit(['Schurke', 1], ['Magieschmied', 5]), undefined);
});
