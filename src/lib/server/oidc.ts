import type { Cookies } from '@sveltejs/kit';
import crypto from 'node:crypto';
import { gleich, packe, packeAus } from './sitzung.ts';

/**
 * Anmeldung über Pocket ID (OpenID Connect, Authorization Code mit PKCE). Hinein kommt nur, wer sein Konto vorher im
 * Profil verknüpft hat, neue Konten entstehen allein über Einladungen.
 * Das ID-Token kommt über TLS direkt vom Anbieter, das sichert die Herkunft (OpenID Connect Core 3.1.3.7). Geprüft
 * werden Aussteller, Empfänger, Ablauf und Nonce.
 */
export class OidcFehler extends Error {}

const COOKIE = 'duskledger_oidc';
const PFAD = '/login/oidc';
const MINUTEN = 10;

/** Aus der Umgebung, siehe .env.example. null: nicht eingerichtet */
export function anbieter() {
	const aussteller = process.env.OIDC_ISSUER?.trim().replace(/\/+$/, '');
	const client = process.env.OIDC_CLIENT_ID?.trim();
	if (!aussteller || !client) return null;
	return { aussteller, client, geheimnis: process.env.OIDC_CLIENT_SECRET?.trim() ?? '', name: process.env.OIDC_LABEL?.trim() || 'Pocket ID' };
}

type Adressen = { issuer: string; authorization_endpoint: string; token_endpoint: string };
/** Zwischen dem Weg zum Anbieter und der Rückkehr. `verknuepfe` ist das Konto, das verknüpft werden soll. */
type Ablauf = { state: string; nonce: string; pruefer: string; ziel: string; verknuepfe: number | null; seit: number };

async function frage(adresse: string, init?: RequestInit): Promise<{ status: number; daten: Record<string, unknown> }> {
	try {
		const a = await fetch(adresse, { ...init, signal: AbortSignal.timeout(10_000) });
		const daten: unknown = await a.json().catch(() => null);
		return { status: a.status, daten: typeof daten === 'object' && daten ? (daten as Record<string, unknown>) : {} };
	} catch (e) {
		throw new OidcFehler(`${new URL(adresse).origin} ist nicht erreichbar.`, { cause: e });
	}
}

let bekannt: Adressen | undefined;
async function adressen(aussteller: string): Promise<Adressen> {
	if (bekannt?.issuer === aussteller) return bekannt;
	if (!URL.canParse(aussteller)) throw new OidcFehler('OIDC_ISSUER ist keine Adresse.');
	const { status, daten } = await frage(`${aussteller}/.well-known/openid-configuration`);
	const { issuer, authorization_endpoint, token_endpoint } = daten;
	if (status !== 200) throw new OidcFehler(`Die Konfiguration des Anbieters fehlt (HTTP ${status}).`);
	if (typeof issuer !== 'string' || issuer.replace(/\/+$/, '') !== aussteller) throw new OidcFehler(`OIDC_ISSUER passt nicht, der Anbieter nennt sich ${issuer}.`);
	if (typeof authorization_endpoint !== 'string' || typeof token_endpoint !== 'string') throw new OidcFehler('Die Konfiguration des Anbieters ist unvollständig.');
	return (bekannt = { issuer: aussteller, authorization_endpoint, token_endpoint });
}

const zufall = () => crypto.randomBytes(32).toString('base64url');
const rueckkehr = (url: URL) => `${url.origin}${PFAD}/callback`;

/** Merkt sich den Ablauf im Cookie und gibt die Adresse beim Anbieter zurück */
export async function starteOidc(cookies: Cookies, url: URL, { ziel, verknuepfe }: Pick<Ablauf, 'ziel' | 'verknuepfe'>): Promise<string> {
	const a = anbieter();
	if (!a) throw new OidcFehler('Pocket ID ist nicht eingerichtet.');
	const { authorization_endpoint } = await adressen(a.aussteller);
	const ablauf: Ablauf = { state: zufall(), nonce: zufall(), pruefer: zufall(), ziel, verknuepfe, seit: Date.now() };
	cookies.set(COOKIE, packe('oidc', ablauf), { path: PFAD, httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: MINUTEN * 60 });
	const dorthin = new URL(authorization_endpoint);
	for (const [name, wert] of Object.entries({
		response_type: 'code',
		client_id: a.client,
		redirect_uri: rueckkehr(url),
		scope: 'openid',
		state: ablauf.state,
		nonce: ablauf.nonce,
		code_challenge: crypto.createHash('sha256').update(ablauf.pruefer).digest('base64url'),
		code_challenge_method: 'S256'
	})) {
		dorthin.searchParams.set(name, wert);
	}
	return dorthin.href;
}

function leseToken(token: unknown): Record<string, unknown> {
	try {
		return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString()) as Record<string, unknown>;
	} catch (e) {
		throw new OidcFehler('Das ID-Token ist nicht lesbar.', { cause: e });
	}
}

/** Löst den Code ein. `oidc` ist die Kennung, wie sie in persons.oidc steht. */
export async function beendeOidc(cookies: Cookies, url: URL): Promise<{ oidc: string; ziel: string; verknuepfe: number | null }> {
	const ablauf = packeAus<Ablauf>('oidc', cookies.get(COOKIE));
	cookies.delete(COOKIE, { path: PFAD });
	const a = anbieter();
	if (!a) throw new OidcFehler('Pocket ID ist nicht eingerichtet.');
	if (!ablauf || Date.now() - ablauf.seit > MINUTEN * 60_000) throw new OidcFehler('Der Anmeldeversuch ist abgelaufen.');
	const p = url.searchParams;
	if (!gleich(p.get('state') ?? '', ablauf.state)) throw new OidcFehler('Die Rückkehr gehört nicht zu diesem Versuch (state).');
	const code = p.get('code');
	if (!code) throw new OidcFehler(`Der Anbieter meldet: ${(p.get('error') ?? 'kein Code').slice(0, 100)}`);

	const { token_endpoint } = await adressen(a.aussteller);
	const koerper = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: rueckkehr(url), code_verifier: ablauf.pruefer });
	const kopf: Record<string, string> = { Accept: 'application/json' };
	if (a.geheimnis) {
		kopf.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(a.client)}:${encodeURIComponent(a.geheimnis)}`).toString('base64')}`;
	} else koerper.set('client_id', a.client);
	const { status, daten } = await frage(token_endpoint, { method: 'POST', headers: kopf, body: koerper });
	if (status !== 200 || !daten.id_token) throw new OidcFehler(`Der Anbieter gibt kein Token heraus (HTTP ${status}, ${daten.error ?? 'ohne Grund'}).`);

	const t = leseToken(daten.id_token);
	const empfaenger = Array.isArray(t.aud) ? t.aud : [t.aud];
	if (typeof t.iss !== 'string' || t.iss.replace(/\/+$/, '') !== a.aussteller) throw new OidcFehler('ID-Token: falscher Aussteller.');
	if (!empfaenger.includes(a.client) || (empfaenger.length > 1 && t.azp !== a.client)) throw new OidcFehler('ID-Token: falscher Empfänger.');
	if (typeof t.exp !== 'number' || t.exp * 1000 < Date.now() - 60_000) throw new OidcFehler('ID-Token: abgelaufen.');
	if (t.nonce !== ablauf.nonce) throw new OidcFehler('ID-Token: Nonce passt nicht.');
	if (typeof t.sub !== 'string' || !t.sub) throw new OidcFehler('ID-Token: ohne Kennung.');
	return { oidc: `${a.aussteller} ${t.sub}`, ziel: ablauf.ziel, verknuepfe: ablauf.verknuepfe };
}
