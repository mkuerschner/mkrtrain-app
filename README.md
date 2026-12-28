# MKR Trainingsapp

Installierbare Web-App (PWA) zum Dokumentieren von Krafttraining. Alle Daten
bleiben lokal im Browser (localStorage) und werden nicht an einen Server
übertragen.

## Funktionen

- **Übungen verwalten**: Name, Basis-Einstellungen am Gerät sowie Grundwert als
  Gewicht (kg) oder Zeit (Minuten)
- **Training dokumentieren**: pro Tag und Übung die Wiederholungen sowie das
  Gewicht beziehungsweise die Zeit für das nächste Mal erfassen
  (gleich / mehr / weniger)
- **Trainingsübersicht**: alle Einträge nach Datum gruppiert anzeigen und nach
  Übung filtern
- **Export & Import**: alle Daten als JSON-Datei sichern, zusammenführen oder
  vollständig ersetzen
- **Offline & installierbar**: über Service Worker und Web App Manifest

## Nutzung

Einfach `index.html` im Browser öffnen – ein Webserver ist nicht nötig.
Für die Nutzung auf dem Handy die App über HTTPS hosten (z. B. GitHub Pages)
und im Browser „Installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen.

## Datenformat

Der Export ist eine JSON-Datei mit dem Schema:

```json
{
  "version": 2,
  "exercises": [
    { "id": "...", "name": "...", "device": "...", "unit": "kg", "value": 60 },
    { "id": "...", "name": "...", "device": "...", "unit": "min", "value": 45 }
  ],
  "entries": [
    { "id": "...", "date": "2026-12-28", "exerciseId": "...", "repetitions": 10, "next": "more" }
  ]
}
```

`unit` ist `kg` oder `min`; `next` ist einer der Werte `same`, `more`, `less`.
Ältere Exporte mit `version: 1` und `weight` werden beim Import automatisch als
Kilogramm übernommen.

## Entwicklung

Keine Abhängigkeiten, kein Build-Schritt. Tests für die Datenlogik laufen mit
der integrierten Test-Runner-Umgebung von Node.js:

```sh
npm test
```
