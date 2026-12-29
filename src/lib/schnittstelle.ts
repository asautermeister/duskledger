import type { Charakter } from './charakter.ts';
import type { Fund } from './foto.ts';

/** Was Gerät und Server austauschen, beschrieben in KONZEPT.md unter „Schnittstelle“ */
export const KONTO_KOPF = 'Duskledger-Konto';
export const MAX_BYTES = 2 * 1024 * 1024;

export type Uebersicht = { id: string; rev: number }[];
export type Senden = { rev: number; dokument: Charakter | null };
export type Fehler = { fehler: string[] };

/** Foto einer Buchseite: vom Gerät verkleinert, als JPEG */
export const FOTO_TYP = 'image/jpeg';
export type FotoAntwort = Fund;
