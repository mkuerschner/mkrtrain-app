# MKR Trainingsapp

Installierbare Web-App (PWA) zum Dokumentieren von Krafttraining. Alle Daten
bleiben lokal im Browser (localStorage) und werden nicht an einen Server
übertragen.

## Funktionen

- **Übungen verwalten**: Name, Basis-Einstellungen am Gerät und Grundgewicht (kg)
- **Training dokumentieren**: pro Tag und Übung die Wiederholungen sowie das
  Gewicht für das nächste Mal erfassen (gleich / mehr / weniger)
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
  "version": 1,
  "exercises": [{ "id": "...", "name": "...", "device": "...", "weight": 60 }],
  "entries": [
    { "id": "...", "date": "2026-12-28", "exerciseId": "...", "repetitions": 10, "next": "more" }
  ]
}
```

`next` ist einer der Werte `same`, `more`, `less`.

## Entwicklung

Keine Abhängigkeiten, kein Build-Schritt. Tests für die Datenlogik laufen mit
der integrierten Test-Runner-Umgebung von Node.js:

```sh
npm test
```
