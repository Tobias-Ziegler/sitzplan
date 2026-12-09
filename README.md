# Sitzplan

🇬🇧 *Seating Plan – offline app for planning classroom seating (macOS, Windows, browser). Interface available in **German and English** (Settings → Language). Try it online: https://tobias-ziegler.github.io/sitzplan/*

Offline-Programm für **macOS und Windows**, um Sitzordnungen im Klassenzimmer zu planen.
Keine Cloud, kein Konto, keine Internetverbindung – alle Daten bleiben auf dem eigenen Computer.

## Funktionen

- **Klassen & Namenslisten** – Namen aus Excel, Word oder der Schulverwaltung einfügen oder CSV/TXT importieren (ein Name pro Zeile, Spalten werden verbunden).
- **Räume & Layouts** – beliebig viele Räume, pro Raum mehrere Layouts (z. B. „Unterricht“ und „Prüfung“).
- **Freier Editor** – 1er- und 2er-Tische (mit Stühlen), einzelne Stühle, frei platzier- und drehbare Trennwände, Lehrerpult, Tafel, Tür. Raster zum Einrasten (Standard 30 cm = ½ Tisch), Mehrfachauswahl, Rückgängig.
- **Vorlagen & Werkzeuge** – Standard Unterricht (2er-Gruppen mit Gang) und Standard Prüfung (Paare gegenüber mit Trennwand, Reihen versetzt) für jeden neuen Raum; dazu Reihen, Trennwände automatisch setzen, 2er-Tische teilen.
- **Sitzpläne** – Schüler per Drag & Drop platzieren und tauschen oder zufällig verteilen (z. B. für Prüfungen).
- **PDF-Export** – Vektor-PDF (A4/A3), Schüler- oder Lehrersicht, optional Platznummern und Namensliste.
- **Deutsch & Englisch** – Sprache unter *Einstellungen* umschaltbar (Standard: Systemsprache).
- **Datensicherung** – alle Daten als Datei exportieren/importieren (z. B. für einen zweiten Computer).

## Online-Version

Ohne Installation im Browser: **https://tobias-ziegler.github.io/sitzplan/**
Die Seite wird nur ausgeliefert, alle Daten bleiben im Speicher des eigenen Browsers (kein Server, kein Konto). Regelmässig unter *Einstellungen → Daten sichern* exportieren, da Browser-Daten beim Löschen des Verlaufs verloren gehen können.

## Installation

Die fertigen Installer werden von GitHub Actions gebaut:
**Actions → „Build (macOS & Windows)“ → neuester Lauf → Artifacts** (oder unter *Releases*, falls ein Release erstellt wurde).

- **Windows:** `Sitzplan_x.y.z_x64-setup.exe` ausführen. Da die App nicht signiert ist, erscheint evtl. „Der Computer wurde durch Windows geschützt“ → *Weitere Informationen* → *Trotzdem ausführen*.
- **macOS:** `.dmg` öffnen und *Sitzplan* in *Programme* ziehen. Da die App nicht von Apple beglaubigt ist, beim ersten Start: *Systemeinstellungen → Datenschutz & Sicherheit → „Dennoch öffnen“*. Alternativ im Terminal: `xattr -cr /Applications/Sitzplan.app`

### Speicherort der Daten

- macOS: `~/Library/Application Support/ch.modual.sitzplan/sitzplan.json`
- Windows: `%APPDATA%\ch.modual.sitzplan\sitzplan.json`

Bei jedem Speichern wird die Vorversion als `sitzplan.backup.json` aufbewahrt.

## Selbst bauen

Voraussetzungen: [Rust](https://rustup.rs), [Node.js](https://nodejs.org) ≥ 18 und die [Tauri-Voraussetzungen](https://v2.tauri.app/start/prerequisites/) des Betriebssystems.

```bash
npm install
npm run dev      # Entwicklungsmodus
npm run build    # Installer in src-tauri/target/release/bundle/
```

Die Oberfläche (`src/`) ist reines HTML/CSS/JavaScript ohne Build-Schritt und lässt sich zum Testen auch im Browser öffnen
(`python3 -m http.server -d src`), die Daten liegen dann im Browser-Speicher.

### Neue Version veröffentlichen

Version in `package.json`, `src-tauri/Cargo.toml` und `src-tauri/tauri.conf.json` erhöhen, dann:

```bash
git tag v0.2.0 && git push --tags
```

GitHub Actions erstellt einen Release-Entwurf mit den Installern.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/app.js` | Oberfläche: Klassen, Raum-Editor, Sitzpläne, Einstellungen |
| `src/geo.js` | Geometrie der Elemente, Sitzplätze, Textbreiten |
| `src/pdf.js` | Eigener Vektor-PDF-Generator (ohne Bibliotheken) |
| `src/i18n.js` | Übersetzungen (Deutsch/Englisch) |
| `src/store.js` | Datenmodell, Speichern, Rückgängig, Vorlagen |
| `src-tauri/` | Rust/Tauri-Hülle: lokale Datei speichern/laden, Datei-Dialoge |

## Lizenz

[MIT](LICENSE) – frei nutzbar, veränderbar und weitergebbar.

Inspiriert von SeatMatch (Lesson Gear). Dieses Projekt ist eine eigenständige Neuentwicklung und enthält keinen Code oder Inhalte daraus.
