/** Tastatur oder Stift, je Gerät gemerkt: auf dem Handy tippt man, auf dem iPad schreibt man */
export type Schreibart = 'text' | 'stift';
const SCHLUESSEL = 'schreibart';

export function gemerkteArt(): Schreibart {
	try {
		return localStorage.getItem(SCHLUESSEL) === 'stift' ? 'stift' : 'text';
	} catch {
		return 'text';
	}
}

export function merkeArt(art: Schreibart) {
	try {
		localStorage.setItem(SCHLUESSEL, art);
	} catch {
		// Dann eben nur bis zum nächsten Öffnen
	}
}
