import type { Charakter } from './charakter.ts';

/** Was Gerät und Server austauschen, beschrieben in KONZEPT.md unter „Schnittstelle“ */
export const KONTO_KOPF = 'Duskledger-Konto';
export const MAX_BYTES = 2 * 1024 * 1024;

export type Uebersicht = { id: string; rev: number }[];
export type Senden = { rev: number; dokument: Charakter | null };
export type Fehler = { fehler: string[] };
