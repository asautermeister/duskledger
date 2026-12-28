import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');

function helligkeit(name: string) {
	const hex = css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))?.[1];
	assert.ok(hex, `Farbe --${name} fehlt in app.css`);
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function kontrast(a: string, b: string) {
	const [dunkel, hell] = [helligkeit(a), helligkeit(b)].sort((x, y) => x - y);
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
