// Übersetzungen. Schlüssel = deutscher Text, Platzhalter in {geschweiften Klammern}.
const EN = {
  // Navigation & allgemein
  'Sitzplan': 'Seating Plan', 'Klassen': 'Classes', 'Räume & Layouts': 'Rooms & Layouts', 'Sitzpläne': 'Seating plans', 'Einstellungen': 'Settings',
  'Daten lokal gespeichert': 'Data saved locally', 'speichert …': 'saving …', 'Fehler beim Speichern!': 'Error while saving!',
  'Bestätigen': 'Confirm', 'Abbrechen': 'Cancel', 'Löschen': 'Delete', 'Ersetzen': 'Replace', 'Leeren': 'Clear', 'Übernehmen': 'Apply',
  'Erstellen': 'Create', 'Duplizieren': 'Duplicate', 'Umbenennen': 'Rename', 'Kopieren': 'Copy', 'Name': 'Name', 'Entfernen': 'Remove',
  'Rückgängig': 'Undone', 'Wiederholt': 'Redone', '+ Neu': '+ New',
  // Klassen
  '{n} Schüler': '{n} students', 'Namen einfügen …': 'Paste names …', 'Datei importieren …': 'Import file …', 'Klasse löschen': 'Delete class',
  'Name eingeben und Enter drücken': 'Type a name and press Enter',
  'Tipp: Ganze Listen aus Excel, Word oder der Schulverwaltung mit „Namen einfügen“ übernehmen – ein Name pro Zeile.': 'Tip: Copy whole lists from Excel, Word or your school software with “Paste names” – one name per line.',
  'Noch keine Klasse.': 'No class yet.', '+ Klasse anlegen': '+ Create class', 'Neue Klasse': 'New class', 'Name der Klasse': 'Class name',
  'Datei konnte nicht gelesen werden: ': 'Could not read file: ', 'Namensliste (CSV/TXT)': 'Name list (CSV/TXT)',
  'Klasse „{name}“ mit {n} Schülern löschen?': 'Delete class “{name}” with {n} students?',
  'Auch {n} zugehörige Sitzpläne werden gelöscht.': '{n} related seating plans will be deleted as well.',
  '– Vorschau –': '– Preview –', '{n} neue Namen': '{n} new names', ', {n} doppelt (übersprungen)': ', {n} duplicates (skipped)',
  'Namen einfügen – {name}': 'Paste names – {name}',
  'Ein Name pro Zeile. Spalten (Tab, Semikolon, Komma) werden zu einem Namen verbunden.': 'One name per line. Columns (tab, semicolon, comma) are joined into one name.',
  'Erste zwei Spalten tauschen (z. B. „Meier; Anna“ → „Anna Meier“)': 'Swap first two columns (e.g. “Smith; Anna” → “Anna Smith”)',
  '{n} Namen hinzugefügt': '{n} names added',
  // Editor
  'Noch kein Raum.': 'No room yet.', '+ Raum anlegen': '+ Create room', 'Raum wählen': 'Choose room', 'Neuen Raum anlegen': 'Create new room', '+ Raum': '+ Room',
  'Raum kopieren': 'Copy room', 'Doppelklick: umbenennen': 'Double-click: rename', 'Neues Layout': 'New layout', '+ Layout': '+ Layout',
  'Layout duplizieren': 'Duplicate layout', 'Layout löschen': 'Delete layout', 'Elemente': 'Elements', 'Ziehen oder klicken': 'Drag or click',
  'Vorlagen': 'Templates', 'Reihen mit 2er-Tischen': 'Rows of double desks', 'Reihen mit 1er-Tischen': 'Rows of single desks', 'Prüfung mit Trennwänden': 'Exam with partitions', 'Standard Unterricht': 'Standard lesson', 'Standard Prüfung': 'Standard exam', 'Prüfung in Reihen': 'Exam in rows',
  'Werkzeuge': 'Tools', 'Trennwände automatisch': 'Add partitions automatically', '2er → 2× 1er teilen': 'Split double → 2× single',
  'Raster': 'Grid', 'Einrasten': 'Snap to grid', ' (½ Tisch)': ' (½ desk)', 'Einpassen': 'Fit',
  'Ziehen = verschieben': 'Drag = move', 'Klick = Mehrfachauswahl': 'click = multi-select', '= ohne Raster': '= no grid', '= drehen': '= rotate',
  'Raum „{name}“ mit allen Layouts löschen?': 'Delete room “{name}” with all its layouts?',
  'Auch {n} Sitzpläne in diesem Raum werden gelöscht.': '{n} seating plans in this room will be deleted as well.',
  'Name (z. B. Prüfung, Gruppenarbeit)': 'Name (e.g. Exam, Group work)', 'Layout {n}': 'Layout {n}',
  'Ein Raum braucht mindestens ein Layout.': 'A room needs at least one layout.',
  'Layout „{name}“ löschen?': 'Delete layout “{name}”?', 'Auch {n} Sitzpläne mit diesem Layout werden gelöscht.': '{n} seating plans using this layout will be deleted as well.',
  'Alle Elemente in diesem Layout durch die Vorlage ersetzen?': 'Replace all elements in this layout with the template?',
  'Keine passenden Tischreihen gefunden (Tische müssen nebeneinander stehen).': 'No matching rows of desks found (desks must stand side by side).',
  '{n} Trennwände eingefügt': '{n} partitions added', 'Keine 2er-Tische (in der Auswahl) gefunden.': 'No double desks found (in the selection).',
  'Neuer Raum': 'New room', 'Name des Raums': 'Room name', 'Zimmer {n}': 'Room {n}', 'Unterricht': 'Lesson', 'Prüfung': 'Exam', 'Layout umbenennen': 'Rename layout',
  'Drehen': 'Rotate', 'Länge/Richtung ziehen': 'Drag length/direction', 'Breite ziehen': 'Drag width',
  '{n} Plätze · {w} Trennwände': '{n} seats · {w} partitions', 'Raum': 'Room', 'Layout': 'Layout', 'Breite (cm)': 'Width (cm)', 'Tiefe (cm)': 'Depth (cm)',
  '{n} Plätze, {m} Elemente': '{n} seats, {m} elements',
  'TIPPS_HTML': '<b>Tips</b><br>Drag an element from the palette or click it.<br>Drag a frame = select several.<br><kbd>R</kbd> rotate 90°, <kbd>Shift</kbd>+<kbd>R</kbd> 15°<br><kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate<br><kbd>Del</kbd> delete<br>Arrow keys = move<br><kbd>Ctrl</kbd>+<kbd>Z</kbd> undo<br><kbd>Ctrl</kbd>+mouse wheel = zoom',
  'Drehung (°)': 'Rotation (°)', 'Länge (cm)': 'Length (cm)', 'Beschriftung (optional)': 'Label (optional)', 'z. B. A1': 'e.g. A1', 'Stühle anzeigen': 'Show chairs',
  '{n} Elemente gewählt': '{n} elements selected', 'Verschieben: eines der gewählten Elemente ziehen.': 'To move: drag one of the selected elements.',
  // Elemente (geo.js)
  '1er-Tisch': 'Single desk', '2er-Tisch': 'Double desk', 'Stuhl': 'Chair', 'Trennwand': 'Partition', 'Lehrerpult': "Teacher's desk", 'Tafel': 'Board', 'Tür': 'Door',
  // Sitzpläne
  'Zuerst eine Klasse und einen Raum anlegen.': 'Create a class and a room first.', 'Neuer Sitzplan': 'New seating plan', 'Klasse': 'Class',
  'Noch kein Sitzplan.': 'No seating plan yet.', '+ Sitzplan erstellen': '+ Create seating plan', 'Zufällig verteilen …': 'Random seating …',
  'Ansicht umschalten': 'Switch view', 'Lehrersicht': 'Teacher view', 'Schülersicht': 'Student view', 'PDF exportieren': 'Export PDF',
  'NICHT PLATZIERT ({n})': 'NOT SEATED ({n})', 'Alle Schüler sind platziert.': 'All students are seated.',
  'Namen auf einen Platz ziehen – oder Name anklicken, dann Platz anklicken. Auf besetzten Platz ziehen = tauschen. Zurück in diese Liste ziehen = entfernen.': 'Drag names onto a seat – or click a name, then a seat. Drop on an occupied seat = swap. Drag back into this list = remove.',
  '{a} von {b} Plätzen belegt · {n} Schüler': '{a} of {b} seats taken · {n} students',
  'Alle Plätze in diesem Sitzplan leeren?': 'Clear all seats in this seating plan?', 'Sitzplan „{name}“ löschen?': 'Delete seating plan “{name}”?',
  'Raum/Layout fehlt – bitte oben wählen.': 'Room/layout missing – please choose above.', 'Zufällig verteilen': 'Random seating',
  '{s} Schüler · {p} Plätze': '{s} students · {p} seats', '– {n} Schüler haben keinen Platz!': '– {n} students have no seat!',
  'Alle Schüler neu verteilen': 'Reseat all students', 'Nur nicht platzierte Schüler auf freie Plätze': 'Only unseated students onto free seats',
  'Bei freien Plätzen: Lücken gleichmässig verteilen': 'With free seats: spread gaps evenly', 'Verteilen': 'Seat',
  'Zufällig verteilt – rückgängig mit Strg+Z': 'Randomly seated – undo with Ctrl+Z',
  'Titel': 'Title', 'Untertitel': 'Subtitle', 'Papier': 'Paper', 'A4 quer': 'A4 landscape', 'A4 hoch': 'A4 portrait', 'A3 quer': 'A3 landscape', 'Ansicht': 'View',
  'Schülersicht (Tafel oben)': 'Student view (board at top)', 'Lehrersicht (Tafel unten)': 'Teacher view (board at bottom)',
  'Platznummern anzeigen': 'Show seat numbers', 'Zusätzliche Seite: Namensliste mit Platznummern': 'Extra page: name list with seat numbers',
  'PDF speichern': 'Save PDF', 'PDF gespeichert': 'PDF saved', 'Fehler beim Export: ': 'Export error: ', 'Sitzplan {d}': 'Seating plan {d}',
  // PDF
  'Erstellt mit Sitzplan': 'Created with Seating Plan', 'Ansicht: Lehrersicht (Tafel unten)': 'View: teacher (board at bottom)',
  'Ansicht: Schülersicht (Tafel oben)': 'View: students (board at top)', ' – Namensliste': ' – Name list',
  // Einstellungen
  'Daten': 'Data', 'Alle Daten werden nur lokal auf diesem Computer gespeichert': 'All data is stored only locally on this computer',
  ' (Browser-Speicher).': ' (browser storage).',
  '{c} Klassen · {s} Schüler · {r} Räume · {p} Sitzpläne': '{c} classes · {s} students · {r} rooms · {p} seating plans',
  'Daten sichern (Datei exportieren) …': 'Back up data (export file) …', 'Daten laden (Datei importieren) …': 'Load data (import file) …',
  'Für einen zweiten Computer: hier exportieren, Datei übertragen (USB-Stick, Mail, …) und dort importieren. Beim Import werden die aktuellen Daten ersetzt.': 'For a second computer: export here, transfer the file (USB stick, e-mail, …) and import it there. Importing replaces the current data.',
  'Raster im Raum-Editor': 'Grid in the room editor', 'Masse: 1er-Tisch 60 × 40 cm, 2er-Tisch 120 × 40 cm.': 'Sizes: single desk 60 × 40 cm, double desk 120 × 40 cm.',
  'Über': 'About', 'Sitzplan 0.1.0 – offline, ohne Konto, ohne Internetverbindung.': 'Seating Plan 0.1.0 – offline, no account, no internet connection.',
  'Daten exportiert': 'Data exported', 'Sitzplan-Daten': 'Seating plan data', 'Keine gültige Sitzplan-Datei.': 'Not a valid seating plan file.',
  'Aktuelle Daten durch die Datei ersetzen? ({c} Klassen, {r} Räume, {p} Sitzpläne)': 'Replace current data with the file? ({c} classes, {r} rooms, {p} seating plans)',
  'Daten importiert (rückgängig mit Strg+Z)': 'Data imported (undo with Ctrl+Z)', 'Sprache': 'Language',
  // Beispieldaten
  'Zimmer 1 (Beispiel)': 'Room 1 (example)', 'Beispielklasse': 'Example class', 'Beispiel-Sitzplan': 'Example seating plan',
};

const DICTS = { en: EN };
const KEY = 'sitzplan-lang';
let lang = (() => {
  try { const s = localStorage.getItem(KEY); if (s === 'de' || s === 'en') return s; } catch {}
  return (navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
})();

export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem(KEY, l); } catch {} document.documentElement.lang = l; }
document.documentElement.lang = lang;

/** Übersetzt einen deutschen Text; {platzhalter} werden ersetzt. */
export function _t(s, vars) {
  let r = (DICTS[lang] && DICTS[lang][s]) ?? s;
  if (s === 'TIPPS_HTML' && lang === 'de') r = '<b>Tipps</b><br>Element aus der Palette ziehen oder anklicken.<br>Rahmen aufziehen = mehrere wählen.<br><kbd>R</kbd> 90° drehen, <kbd>Shift</kbd>+<kbd>R</kbd> 15°<br><kbd>Strg</kbd>+<kbd>D</kbd> duplizieren<br><kbd>Entf</kbd> löschen<br>Pfeiltasten = verschieben<br><kbd>Strg</kbd>+<kbd>Z</kbd> rückgängig<br><kbd>Strg</kbd>+Mausrad = Zoom';
  if (vars) for (const [k, v] of Object.entries(vars)) r = r.split(`{${k}}`).join(String(v));
  return r;
}
