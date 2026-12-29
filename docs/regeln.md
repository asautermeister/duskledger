# Regeln und Kontrollwerte (D&D 5e, 2014)

- Modifikator: `floor((Wert − 10) / 2)`; Übungsbonus: `2 + floor((Gesamtstufe − 1) / 4)`
- Fertigkeit: Modifikator + Übungsbonus (`geuebt`) oder doppelt (`expertise`)
- `alleskoenner`: sonst halber Übungsbonus, abgerundet, auf ungeübte Attributswürfe, auch auf Initiative
- Passive Wahrnehmung: 10 + Wahrnehmung; Zauber-SG: 8 + Übungsbonus + Modifikator; Zauberangriff ohne die 8
- Kritischer Treffer: nur die Schadenswürfel doppelt, auch beim Zusatzschaden
- Gegenstände: Boni wirken angelegt und, falls nötig, eingestimmt, und zählen alle zusammen. Ein Attribut wird auf den höchsten
  Wert angehoben, wer mehr hat, behält es. Vorteil steht nur dabei und ändert auch die passive Wahrnehmung nicht.
  Höchstens drei Einstimmungen, die App warnt nur
- Schaden zieht zuerst temporäre TP ab. Bei 0 TP endet Konzentration
- Konzentration bei Schaden: KON-Rettungswurf gegen SG 10 oder halben Schaden, der höhere Wert → nur Hinweis zeigen.
  Zählt auch, wenn temporäre TP den Schaden abfangen
- Schaden bei 0 TP: 1 Fehlschlag (kritisch 2). Bleiben nach 0 TP noch so viele Punkte wie die maximalen TP: sofort tot
- Todeswurf: 1 zählt als zwei Fehlschläge, 20 bringt 1 TP. Heilung setzt Todeswürfe zurück
- Im Spielstand heißt bei 0 TP: 3 Erfolge = stabil, 3 Fehlschläge = tot. Schaden beendet „stabil“ und zählt von vorn
- Temporäre TP addieren sich nicht, der Spieler wählt
- Wirken: Zauber mit `kostet` nur über die Ressource, sonst Platz ab Zaubergrad, Paktplatz oder Ritual ohne Platz
- Kurze Rast: Ressourcen `kurz` und Paktplätze; Trefferwürfel und gewürfelte TP trägt der Spieler selbst ein
- Lange Rast: TP, Zauberplätze, Ressourcen `kurz` und `lang`, halbe Trefferwürfel (abgerundet, mindestens 1, die
  größten zuerst). Temporäre TP und Konzentration enden. Erschöpfung nur als Hinweis

Umgesetzt in `src/lib/werte.ts`, `src/lib/gegenstaende.ts` und `src/lib/spielstand.ts`.

## Kontrollwerte
| | Mira (`beispiele/mira.json`) | Borin (`beispiele/borin.json`) |
|---|---|---|
| Übungsbonus | +2 | +3 |
| Initiative | +3 | +1 |
| Passive Wahrnehmung | 14 | 14 |
| Zauber-SG / Angriff | 12 / +4 | 13 / +5 |
| Rettungswürfe STR GES KON INT WEI CHA | 3 5 1 0 2 −1 | 6 1 5 0 1 2 |
| Wahrnehmung | +4 | +4 |
| Heimlichkeit | +5 | +1 |

Echte Charaktere bleiben in `privat/`. Liegen dort JSON-Dateien im Format `charakter-v1`, prüft `npm test` sie mit
und vergleicht sie mit `privat/kontrollwerte.json`, falls es die gibt: je Dateiname die erwarteten Werte, benannt
wie in `src/lib/werte.ts`.

## Quellen für das Nachschlagewerk
- SRD 5.1 deutsch, CC-BY-4.0: https://media.dndbeyond.com/compendium-images/srd/5.1/SRD_CC_v5.1_DE.pdf
  - Übernommen: 319 Zauber, 15 Zustände, 191 Gegenstände, 239 magische Gegenstände, 11 Waffeneigenschaften, das Kampfkapitel (65 Abschnitte) und die 12 Klassen mit Stufentabelle und je einer Unterklasse in `src/lib/srd/`. Nicht von Hand ändern, sondern mit `scripts/srd-lesen.mjs`
    neu erzeugen (Aufruf steht dort). Berichtigt sind einzelne Fehler im PDF, siehe `BERICHTIGT`, `OHNE_GRUPPE`, `SATZFEHLER` und `MAGIEFEHLER`
  - Was ein magischer Gegenstand im Bogen ändert, steht nicht als Zahl im PDF, sondern ist in `WIRKUNG` von Hand aus dem Text übertragen.
    Boni auf Angriff und Schaden, Resistenzen und dauerhaft erhöhte Attribute kennt das Format nicht, sie stehen als Notiz oder nur im Regeltext
  - „Anhänger der Gesundheit“ steht zweimal im SRD. Der ohne Einstimmung heißt hier „Anhänger der Gesundheit (gegen Krankheiten)“
  - Die Namensnennung steht wörtlich so in `Quelle.svelte`, wie das SRD sie verlangt
- Strukturierte Daten, 2014, keine deutsche Fassung: https://github.com/5e-bits/5e-database. Damit abgeglichen wurden
  Grad, Schule, Komponenten und Würfel der Zauber sowie alle Werte der Waffen und Rüstungen, dazu Zauberplätze, bekannte Zauber und die Stufen der Merkmale je Klasse und die Seltenheit und Einstimmung der magischen Gegenstände (nur als Anzahl), außerdem stammt daraus nur die Zuordnung der englischen Zaubernamen
- **Nicht im SRD:** Zauber, Völker, weitere Unterklassen und Hintergründe aus anderen Büchern.
  Solche Texte nur kurz in eigenen Worten und nur in der eigenen Datenbank, nie im Repo.
