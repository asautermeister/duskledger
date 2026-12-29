import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

/**
 * Hält nur Programmdateien und die leere Seitenhülle bereit. Antworten mit persönlichen Daten kommen nie in
 * diesen Speicher, Charaktere liegen in der IndexedDB (src/lib/speicher.ts).
 */
const SPEICHER = `duskledger-${version}`;
const HUELLE = '/huelle';
const pfad = (p: string) => new URL(p, `${self.location.origin}/`).pathname;
const DATEIEN = [...immutable, ...assets].map((d) => pfad(d.path));
const BEKANNT = new Set(DATEIEN);

/** Seiten, die ohne Server auskommen: alles unter src/routes/(app) */
const istAppSeite = (p: string) => p === '/' || p === '/import' || p === '/nachschlagen' || p.startsWith('/charakter/');

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll([...DATEIEN, HUELLE].map((d) => new Request(d, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
	e.waitUntil(
		(async () => {
			for (const name of await caches.keys()) if (name !== SPEICHER) await caches.delete(name);
			await self.clients.claim();
		})()
	);
});

// Eine neue Version wartet, bis der Nutzer sie übernimmt. Sonst verschwänden Dateien, die offene Seiten noch brauchen.
self.addEventListener('message', (e) => {
	if (e.data === 'uebernehmen') void self.skipWaiting();
});

const OHNE_NETZ = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Keine Verbindung – Duskledger</title>
<style>body{margin:0;padding:3rem 1.5rem;text-align:center;font:1.0625rem/1.5 system-ui;color:#e8dfce;background:#0f0b1e}a{display:inline-block;padding:.75rem 1rem;color:#f59e0b}</style>
<h1>Keine Verbindung</h1><p>Für diese Seite muss der Server erreichbar sein.</p><p><a href="/">Zu deinen Charakteren</a></p></html>`;

async function ausSpeicher(schluessel: string, anfrage: Request) {
	return (await (await caches.open(SPEICHER)).match(schluessel)) ?? fetch(anfrage);
}

self.addEventListener('fetch', (e) => {
	const { request } = e;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;
	if (BEKANNT.has(url.pathname)) e.respondWith(ausSpeicher(url.pathname, request));
	else if (request.mode !== 'navigate') return;
	else if (istAppSeite(url.pathname)) e.respondWith(ausSpeicher(HUELLE, request));
	else e.respondWith(fetch(request).catch(() => new Response(OHNE_NETZ, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
