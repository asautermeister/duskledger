# Konzept

## Ziel
Den Charakter am Tisch führen: schnell TP, Zauberplätze und Ressourcen abhaken, nachschlagen, was zu würfeln
ist, und mitschreiben. Muss auch funktionieren, wenn das WLAN ausfällt.

## Rollen
| Rolle | Darf |
|---|---|
| Server-Admin (erstes Konto) | GMs einladen oder ernennen, Konten sperren, Reset-Links, Backup, Einstellungen |
| GM | Runden anlegen, Spieler per Link einladen und entfernen, Charaktere der Runde **lesen** |
| Spieler | eigene Charaktere anlegen, importieren, exportieren, einer Runde zuordnen |

- GM und Spieler gelten **pro Runde**. Am Konto hängt nur, ob jemand Runden anlegen darf. Ein Konto kann
  Admin sein, in einer Runde spielen und eine andere leiten.
- Einladungslink gehört zur Runde: einmalig, 7 Tage, widerrufbar, in der Datenbank nur als Hash. Ohne Konto
  legt man eins an, mit Konto tritt man nur bei.
- Stuft der Admin einen GM zurück, behält der seine Runden, kann aber niemanden mehr einladen. Offene Links verfallen.
- Der Charakter gehört dem Spieler. Er stellt ihn selbst in eine Runde, immer nur in eine. Verlässt er die Runde, sieht
  der GM ihn nicht mehr.
- Passwörter setzt nur der Admin zurück (Link, 2 Tage), sonst könnten GMs Konten übernehmen.
- Der Admin sieht fremde Charaktere in der App nicht. Über Datenbank und Backup wäre es technisch möglich;
  die App soll das offen sagen.
- Mitspieler sehen voneinander nur Name, Volk und Klasse.

**Was der GM sieht:** Werte, TP, Zauber, Merkmale, Ausrüstung, Persönlichkeit und Aussehen. Notizen und Hintergrundgeschichte nur, wenn der
Spieler sie freigibt (`fuerGm`). Der Server filtert das, nicht der Browser.

Ersteinrichtung: Einmal-Code im Container-Log, damit sich kein Fremder zuerst als Admin anlegt.
Anmeldung mit Name und Passwort, zusätzlich optional Pocket ID (OIDC mit PKCE). Hinein kommt damit nur, wer sein Konto
vorher im Profil verknüpft hat. Das Verknüpfen verlangt das Passwort, sonst könnte jemand an einem fremden, noch
angemeldeten Gerät sein eigenes Pocket ID eintragen. Jedes Konto behält sein Passwort.

Es gibt genau ein Admin-Konto. Es lässt sich in der Verwaltung weder sperren noch herabstufen. Vergisst der Admin sein
Passwort, schreibt ein Start mit `ADMIN_RESET=1` einen Reset-Link ins Container-Log.

## Oberfläche
Dunkel. Aufbau siehe `entwurf/`, Farben und Schriften wie hier. Tippflächen mindestens 44 px.

Schriften: Cinzel nur für Schriftzug und große Titel, sonst Fira Sans, Werte mit gleich breiten Ziffern.

| Farbe | Wert | Für |
|---|---|---|
| Mitternacht | `#0f0b1e` | Grund, Schrift auf Gold und Orange |
| Violett | `#2c1a4d` | Kopf, Flächen |
| Pergament | `#e8dfce` | Text |
| Pergament gedämpft | `#b8adc4` | Nebentext |
| Gold | `#f59e0b` | Aktives, Knöpfe |
| Lila | `#8b5cf6` | Magie, Zauberplätze (nur Flächen und Symbole) |
| Lila hell | `#b79bff` | Magie als Text |
| Glut | `#e05326` | TP, Schaden (nur Flächen und Symbole) |
| Glut hell | `#ff9066` | Schaden, Warnung als Text |
| Heilung | `#3f8f68` | Heilung (nur Flächen und Symbole) |
| Heilung hell | `#86d6aa` | Heilung als Text |

Die App selbst bleibt bei Violett und Gold, auch Charakterliste und GM-Übersicht. Erst wenn ein Charakter offen ist
(Bogen, auch beim GM, und Bearbeiten), ersetzen die Farben seiner Klasse Violett (Fläche) und Gold (Akzent). Lila, Glut und Heilung bleiben gleich, weil sie etwas bedeuten. Bei mehreren Klassen zählt die mit der
höchsten Stufe, bei Gleichstand die erste. Unbekannte Klassen behalten Violett und Gold. Reicht eine Farbe der Palette
nicht für lesbaren Text, ist der Akzent die zweite Farbe oder eine aufgehellte. Die Werte stehen in `src/klassen.css`.

Die Grundfarben stehen in `src/app.css`; `tests/farben.test.ts` prüft den Kontrast. Kein Würfel als Knopf, weil die App
nicht würfelt.

- **Kopf:** Porträt, Name, Klasse; RK, Initiative, Zauber-SG, passive Wahrnehmung; Knopf „Laden und sichern“
- **Kampf:** TP mit Zahleneingabe + Schaden/Heilung, bei 0 TP Todesrettung (Erfolg/Fehlschlag), Ressourcen,
  Zauberplätze, Trefferwürfel, Angriffe (aufklappen: Würfel, Schaden, Schaden bei 20, Zusatz erst nach dem
  Treffer), kurze und lange Rast. Verbrauchtes gibt „+“ zurück, dazu nimmt
  „Zurücknehmen“ Schritt für Schritt zurück, solange kein anderes Gerät den Spielstand geändert hat (fehlt im Entwurf).
- **Zauber:** nach Grad, „Wirken“ zieht Platz oder Ressource ab und setzt Konzentration; höheren Platz wählbar (aufklappen)
- **Werte:** Attribute, Rettungswürfe, alle Fertigkeiten
- **Notizen:** Text oder Handschrift, Titel, Datum, Freigabe für den GM. Oben steht immer ein leeres Blatt, gespeichert wird beim Schreiben
- **Mehr** (fehlt im Entwurf): Ausrüstung, Münzen, Merkmale, Geschichte, Persönlichkeit
- **Gegenstände:** in „Mehr“ hinzufügen, ändern, entfernen, anlegen und einstimmen. Ihre Wirkung (RK, Rettungswürfe, Fertigkeiten,
  Vorteil, Attribute, Zauber) rechnet der Bogen ein, „Werte“ nennt, woher sie kommt. Beim Hinzufügen lässt sich ein Gegenstand
  aus dem Nachschlagewerk übernehmen, bei magischen samt Seltenheit, Einstimmung und Wirkung
- **Nachschlagen** (`/nachschlagen`): Zauber, Zustände, Kampfregeln, Klassen, Ausrüstung und magische Gegenstände aus dem SRD 5.1, mit Suche, Bereich, Klasse, Grad und Seltenheit.
  „Nächste Stufe ansehen“ unter „Mehr“ zeigt je Klasse, was beim Aufstieg dazukommt. Eingetragen wird es von Hand.
  Im Bogen öffnet „Regeltext“ den Zauber oder die Waffe, ein Tipp auf Zustand, Klassenmerkmal oder Gegenstand dessen Regeln, sofern es sie im SRD gibt. „Kampfregeln“ in der Kampfansicht zeigt Aktionen, Deckung, Ringen und den Rest des Kapitels. Alles auch offline
- **Aus Buchseite** (nur mit `ANTHROPIC_API_KEY`): Foto einer Regelbuchseite, die Claude API liest Zauber, Merkmale und Gegenstände heraus,
  kurz und in eigenen Worten. Der Spieler prüft, ändert oder entfernt sie, erst dann kommen sie in seinen Charakter. Gleichnamiges
  wird ersetzt. Der Server speichert weder Foto noch Ergebnis. Braucht Verbindung. Gegenstände kommen abgelegt an
- **Bearbeiten:** eine Maske für alle Felder, auch zum Neuanlegen. Geprüft wird beim Speichern. Übernommen wird nur, was in
  der Maske geändert wurde, der Spielstand von anderen Geräten bleibt. Zustände setzt man in der Kampfansicht
- **iPad quer:** links der Bogen, rechts dauerhaft die Notizen (ab 64rem Breite, der Reiter entfällt dann)
- **Runden** (`/runden`): GMs legen an, laden ein, entfernen Spieler. Spieler stellen Charaktere hinein und gehen wieder
- **GM:** Übersicht der Runde mit TP, Konzentration und Zuständen, Bogen nur lesend. Beides fragt alle 10 Sekunden nach und
  zeigt ohne Verbindung den letzten Stand mit Uhrzeit

### Handschrift
- Text: iPadOS „Kritzeln“ wandelt Handschrift in jedem normalen Textfeld um, Deutsch seit 14.5. Dafür normale,
  ausreichend große `<textarea>` verwenden. Vom Nutzer noch nicht mit eigenen Namen getestet.
- Stiftseiten: „Stift“ statt „Text“ über dem Notizblatt, je Gerät gemerkt. Die Seite wächst beim Schreiben, der Radierer nimmt ganze
  Striche weg, „Zurück“ den letzten Schritt. Nur der Stift zeichnet, Finger und Handballen schieben die Seite. Ohne Stift
  hilft „Auch mit dem Finger zeichnen“. Freigabe für den GM wie bei Text
  - Striche liegen als kurze Texte in der Notiz (`striche`, siehe `src/lib/stift.ts`), etwa 40 Zeichen je Strich. Zwei Geräte führen sie Strich
    für Strich zusammen
  - Alles zählt zu den 2 MB je Charakter. Kurz davor lässt sich nichts mehr zeichnen, und die Seite sagt, was zu tun ist
- Nachträgliche Erkennung gespeicherter Seiten: bewusst nicht geplant

## Technik
SvelteKit (Svelte 5), TypeScript, Node, SQLite über better-sqlite3, Zod, adapter-node, ein Container.
Als Web-App auf dem Home-Bildschirm (Manifest, Service Worker).

### Datenmodell (Vorschlag)
- `persons` – Name, Rolle (`admin`, `gm`, `spieler`), Passwort-Hash (scrypt), gesperrt, Sitzungsversion, `oidc` (Aussteller und Kennung)
- `invites` – Hash, Art (`gm`, `reset`, `runde`), Person, Ersteller, Ablauf, benutzt, widerrufen, Runde
- `runden` – Name, `gm_id`; `runde_mitglieder` – Runde, Person
- `charaktere` – UUID, Besitzer, Runde (oder leer), Dokument als JSON (leer = gelöscht), `rev`
- `settings`

Der Charakter ist **ein JSON-Dokument** im Format `charakter-v1`, samt Spielstand und Notizen.

### Offline und Abgleich (der anspruchsvollste Teil, von Anfang an einplanen)
- Der Browser hält die eigenen Charaktere in IndexedDB, getrennt nach Konto. Bedienung wirkt sofort lokal.
- UUID entsteht im Browser, damit auch Anlegen und Import offline gehen.
- Speichern schickt Dokument plus bekannte `rev`. Passt sie nicht, antwortet der Server mit 409 und seinem Stand;
  der Browser führt Basis, lokalen und Server-Stand feldweise zusammen (Notizen nach `id`) und sendet erneut.
  Bei echtem Konflikt im selben Feld gewinnt die lokale Eingabe.
  Umgesetzt in `src/lib/abgleich.ts`:
  - Zauberplätze zählen je Grad, Listen je Eintrag (nach Name, Handschrift je Strich), Todeswürfe und Klassen als Ganzes.
  - TP werden nicht verrechnet: Ändern zwei Geräte sie offline, gilt das zuletzt abgeglichene.
  - Bearbeiten geht vor Löschen, bei Notizen wie beim ganzen Charakter. Freigabe für den GM: im Zweifel privat.
  - Jede Notiz bekommt beim Anlegen und Importieren eine Kennung.
  - Gelöschte Charaktere bleiben auf dem Server als leerer Eintrag mit `rev`, damit andere Geräte davon erfahren.
  - `rev` ist ein Zeitstempel und wächst immer. Ist sie auf dem Server kleiner als auf dem Gerät, wurde ein Backup
    eingespielt, dann gilt der Stand des Geräts.
  - Vor dem Senden merkt sich das Gerät, was unterwegs ist. So schadet eine verlorene Antwort nicht.
- Service Worker speichert nur App-Dateien und die leere Seitenhülle, nie persönliche Antworten des Servers.
- Bogen-Seiten ohne Server-Rendering, damit sie offline öffnen. Verwaltung und Runden brauchen Verbindung.
- Abmelden löscht lokale Daten, vorher warnen, falls etwas nicht übertragen ist.
- Status sichtbar anzeigen: gespeichert, offline, abgemeldet.
- Eine neue Programmversion wartet, bis man sie über einen Hinweis übernimmt.

### Schnittstelle
Für die eigenen Charaktere und für den GM zum Mitlesen. Jede Anfrage nennt im Kopf `Duskledger-Konto` das Konto, dem die Daten auf dem Gerät
gehören. Passt es nicht zur Anmeldung, kommt 401 und das Gerät arbeitet offline weiter.

| Anfrage | Antwort |
|---|---|
| `GET /api/ich` (ohne Konto-Kopf) | `id`, `name` und `rolle` des angemeldeten Kontos, `foto`: ob der Server Fotos lesen kann |
| `GET /api/charaktere` | Liste aus `id` und `rev`, auch gelöschte |
| `GET /api/charaktere/<id>` | `dokument` (null = gelöscht) und `rev`; 404, wenn unbekannt oder fremd |
| `PUT /api/charaktere/<id>` mit `rev` und `dokument` | 200 mit neuer `rev`; 409 mit dem Stand des Servers; 400 mit `fehler`; 413 über 2 MB |
| `POST /api/foto` mit einem JPEG bis 2 MB | Vorschläge: `zauber`, `merkmale`, `gegenstaende`, `unsicher`; 404 ohne Schlüssel; 429 nach 30 Fotos in 15 Minuten je Konto |
| `GET /api/runden/<id>` | nur für den GM: `spieler` (Anzahl) und `charaktere` als Kurzfassung; sonst 404 |
| `GET /api/runden/<id>/<charakter>?rev=` | nur für den GM: `dokument` ohne Privates, `rev`, `spieler`; 204, wenn `rev` noch stimmt; sonst 404 |

Neu anlegen heißt `rev` 0, löschen heißt `dokument` null. Der Server braucht `BODY_SIZE_LIMIT=2M`, sonst lehnt er
schon ab 512 KB ab.

### Import und Export
- Einfügen oder Datei laden, prüfen, verständliche deutsche Fehlermeldung mit Feldname
- Als neuen Charakter anlegen **oder vorhandenen aktualisieren** (Stufenaufstieg im Chat): dabei Porträt,
  Notizen und Spielstand behalten, wenn der Import sie nicht enthält
  - Notizen gehen beim Aktualisieren nie verloren: gleiche Kennung wird ersetzt, neue kommen dazu
  - Steigen die maximalen TP, steigen die aktuellen um denselben Wert mit
  - Was sonst im Import fehlt, wird entfernt. Die Vorschau nennt es vorher
- Export als Datei und in die Zwischenablage

### Sicherheit
Rechte immer auf dem Server prüfen, Limit für Fehlversuche, Cookies `HttpOnly`/`SameSite=Lax`, strenge CSP,
`Referrer-Policy` wegen der Einladungslinks. Tests für fremde Charaktere, private Notizen, benutzte und
abgelaufene Einladungen.

## Hosting
Wie Rezeptkiste: GitHub baut das Image nach ghcr.io, `docker compose` auf dem Heimserver, Caddy davor, Daten im
eigenen Volume, nächtliches Backup der SQLite-Datei mit 30 Tagen Aufbewahrung. Container ohne root und mit
schreibgeschütztem Dateisystem. Der Image-Workflow der Rezeptkiste läuft nur in öffentlichen Repos.

## Etappen
1. **Version 1:** Konten, Rollen, Runden, Bogen mit Bearbeiten, Import/Export, Textnotizen mit Freigabe,
   Offline-Betrieb, Backup, Docker
2. **Version 2:** Stiftseiten (stehen), Regel-Nachschlagewerk aus dem SRD (Zauber, Zustände, Kampfregeln, Klassen, Ausrüstung und magische Gegenstände stehen, weitere Bereiche offen)
3. **Später:** Hilfe beim Stufenaufstieg, optional Würfeln, weitere Farbthemes zur Auswahl (Idee: schillerndes „Opal“)

## Offen
- Braucht ihr weitere Klassen-Sonderfälle? Hexenmeister-Paktplätze sind im Format vorgesehen
