# Duskledger – Hinweise für Claude Code

Selbst gehostete Charakter-App für D&D 5e (Regeln von 2014), genutzt am Spieltisch auf Handy und iPad.
Schwesterprojekt der Rezeptkiste (https://github.com/asautermeister/rezeptkiste).

**Stand: Version 1 aus `KONZEPT.md` steht: Format, Regelrechnung, Konten, Import/Export, Offline-Betrieb, Bogen samt
Bearbeiten, Notizen mit Freigabe, Runden mit GM-Ansicht, Anmeldung mit Pocket ID, Docker und Backup.**

## Zuerst lesen
1. `KONZEPT.md` – Funktionen, Rollen, Datenmodell, Offline-Abgleich, Etappen, offene Punkte
2. `docs/charakter-format.md` und `schema/charakter-v1.schema.json` – Import/Export-Format
3. `docs/regeln.md` – Berechnungen mit Kontrollwerten, Quellen und Lizenzen
4. `entwurf/handy.png`, `entwurf/ipad.png` – vom Nutzer gesehener Entwurf, Quelltext in `entwurf/quelle/`
5. `privat/server.md` – Zielserver (nicht im Repo)

## Feste Vorgaben des Nutzers
- **Die App würfelt nicht.** Sie zeigt, was zu würfeln ist. Würfeln höchstens später und optional.
- Import und Export von Charakteren, auch von im Claude-Chat erzeugten (JSON einfügen).
- Rollen: erstes Konto = Server-Admin; er legt GMs an; GMs laden ihre Runde ein.
- Einladung über Token-Link wie in der Rezeptkiste.
- Nutzung auf iPad mit Stift.

Alles andere in KONZEPT.md sind Vorschläge von Claude, die der Nutzer gesehen, aber nicht einzeln bestätigt hat.

## Arbeitsweise
- Oberfläche, Kommentare und Commits auf Deutsch. Knapp antworten.
- Die Rezeptkiste als Vorlage nutzen (Konten, Sitzungen, OIDC, Einrichtung, Dockerfile, Workflows), aber
  nur übernehmen, was hier gebraucht wird: kein gemeinsames Passwort.
- KI liest nur Fotos von Buchseiten (`src/lib/server/foto.ts`) und bleibt wahlfrei: Ohne `ANTHROPIC_API_KEY` läuft die App
  vollständig. Testdaten dafür sind erfunden, nie aus Büchern.
- Datenbank nur über neue Migrationen ändern.
- Seiten unter `src/routes/(app)` laufen ohne Server (kein `+page.server.ts`, kein `+layout.server.ts`), Charaktere
  dort nur über `src/lib/geraet.svelte.ts` lesen und ändern. Neue Adressen auch in `src/service-worker/index.ts` eintragen.
- Im Bogen den Spielstand nur über `Bogen.tue` (`src/lib/bogen.svelte.ts`) ändern, damit sich jeder Schritt zurücknehmen lässt.
- Die Teile des Bogens (`src/lib/components/bogen/`) zeigen ohne `bogen` keine Knöpfe, so liest der GM mit. Was er sehen darf,
  entscheidet `sichtFuerGm` (`src/lib/runde.ts`) auf dem Server. Neue private Felder dort herausnehmen.
- Layout im Bogen über Container-Abfragen (`@container bogen`), weil auf dem iPad quer rechts die Notizen stehen.
- Farben: `--violett` (Fläche) und `--gold` (Akzent) wechseln je Klasse, solange ein Charakter offen ist (`src/klassen.css`), deshalb keine festen Farbwerte in Komponenten.
- Keine externen Ressourcen (Schriften, CDN); strenge CSP. Schriften kommen über @fontsource.
- Regelrechnung, Rasten, Import und Abgleich als reine Funktionen in `src/lib/` mit Tests (`npm test`).
- Vor dem Abschluss: `npm run schutz`, `npm run check`, `npm test`, `npm run build`, Ansicht bei 390×844 und 1180×820.
- **Nie ins Repo:** `privat/` und `entwurf/` (Kampagnennotizen, Porträt), Domains, Zugangsdaten, Texte aus gekauften Büchern.
