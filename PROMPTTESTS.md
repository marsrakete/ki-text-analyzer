# Frei erzeugte KI-Texte sammeln

Gemeinsamer Einstieg für beide Sammlungen, einschließlich Konfiguration, Auswertung und Übernahme geprüfter Verbesserungen in die Textanalyse: [TESTSAMMLUNGEN.md](TESTSAMMLUNGEN.md).

`collect-prompt-tests.ps1` lässt zehn feste Schreibaufgaben von Gemini und ChatGPT bearbeiten. Es erfasst bis zu **20 frei erzeugte Texte** und prüft sie anschließend mit unserer lokalen Webseite einschließlich beider SynthID-Referenzprüfungen.

Die Nachrichten-Sammlung bleibt unabhängig davon bestehen. Diese neue Sammlung benötigt keine RSS-Artikel und erfindet keine menschlichen Vergleichstexte.

## Start

Voraussetzungen wie bei der RSS-Variante: Node.js 24 oder neuer, installiertes Microsoft Edge und die Projektabhängigkeiten (`npm ci`). Für die Chats wird eine Internetverbindung benötigt. Die anschließende Analyse läuft lokal.

```powershell
.\collect-prompt-tests.ps1 -RunName frei-01
```

Der Standard ist **automatisch**: vorbereiten, beide Chats nacheinander bearbeiten, Antworten speichern, lokal analysieren und einen Bericht schreiben. Ein zusätzliches `-Automatic` ist nicht nötig, wird aber ebenfalls akzeptiert. Mit `-Manual` werden Versand und Übernahme im Browser einzeln bestätigt. Beide Schalter können nicht gemeinsam verwendet werden.

Für jede Aufgabe und jeden Anbieter beginnt eine neue Unterhaltung. Das Skript nutzt einen eigenen sichtbaren Edge-Kontext ohne dauerhaftes Profil. Nur die Schreibaufgabe wird übertragen, kein Nachrichtentext und keine bestehende Testsammlung. Die Chat-Selektoren, Abschlussprüfung und Behandlung von Zugangshürden werden mit der RSS-Variante gemeinsam verwendet.

Bei Anmeldung, CAPTCHA, Limits oder nicht eindeutig erkannten Antworten hält die Automatik an. Die entsprechende Hürde bedienst du selbst. Es gibt keine Garantie, dass alle 20 Antworten ohne Unterbrechung entstehen. Ein tatsächlich gesendeter Versuch wird beim Fortsetzen nicht automatisch erneut gesendet.

## Die zehn Aufgaben

Alle Aufgaben verlangen einen eigenständigen deutschen Text mit 400–500 Wörtern, ohne Vorwort, Nachwort oder Markdown. Es gibt keine Anweisung, „menschlich“ zu schreiben oder Detektoren zu umgehen.

| Textsorte                    | Aufgaben                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Kurzgeschichte               | Ein an die eigene Person adressierter Brief im Zug; ein Schlüssel vor einem geschlossenen Café; ein Anruf aus der Zukunft |
| Erfundener Erfahrungsbericht | Ein chaotischer Umzug; der erste Tag im Repair-Café; eine Bahnreise mit verpasster Verbindung                             |
| Erklärtext                   | Funktionsweise eines Kühlschranks; Wirkung von Stadtbäumen auf die Hitze                                                  |
| Stellungnahme                | Autofreie Innenstädte; Smartphones während des Schultags                                                                  |

Die vollständigen Prompts stehen in `config/prompt-tests.config.json`. Beim Anlegen eines Runs werden die Aufgaben samt Wortgrenzen in `run.json` eingefroren. Änderungen an der Konfiguration wirken erst für einen neuen Run. Mit einem anderen `RunName` lassen sich dieselben Aufgaben erneut bearbeiten; solche Wiederholungen sind keine neuen unabhängigen Aufgaben.

## Einzelne Schritte und Fortsetzung

| Modus      | Zweck                                                                            |
| ---------- | -------------------------------------------------------------------------------- |
| `All`      | Standard: vorbereiten → Chats → Analyse → Bericht                                |
| `Prepare`  | Zehn Aufgaben lokal anlegen, ohne Netzwerk oder Browser                          |
| `Chats`    | Fehlende, noch nicht gesendete Aufgaben im bestehenden Run bearbeiten            |
| `Review`   | Gespeicherte Antworten lokal im Terminal kontrollieren                           |
| `Evaluate` | Vorhandene übernommene Antworten lokal neu analysieren und Bericht aktualisieren |
| `Report`   | Nur vorhandene Messwerte zusammenfassen; keine Chats, Browser oder Neuberechnung |
| `Import`   | Eine im Browser gerettete Antwort aus einer UTF-8-Datei ergänzen                 |

```powershell
# Erst nur die Aufgaben vorbereiten und run.json ansehen:
.\collect-prompt-tests.ps1 -Mode Prepare -RunName frei-01

# Chats automatisch durchführen oder nach Unterbrechung fortsetzen:
.\collect-prompt-tests.ps1 -Mode Chats -RunName frei-01

# Anschließend lokal analysieren, Bericht wird dabei mitgeschrieben:
.\collect-prompt-tests.ps1 -Mode Evaluate -RunName frei-01

# Spätere Inhaltskontrolle; Enter übernimmt, s verwirft, q beendet:
.\collect-prompt-tests.ps1 -Mode Review -RunName frei-01

# Danach reicht dieser Befehl zum Aktualisieren der Prüfstatuswerte im Bericht:
.\collect-prompt-tests.ps1 -Mode Report -RunName frei-01

Get-Help .\collect-prompt-tests.ps1 -Full
```

Bei einem gestoppten Chat-Schritt führt `All` keine anschließende Analyse aus. Bereits gespeicherte Antworten bleiben erhalten. Nach Behebung der Ursache mit demselben Run fortsetzen oder `Evaluate` für die vorhandenen Antworten starten. Bei einem bereits gesendeten, aber nicht erfassten Versuch den manuellen Import verwenden.

```powershell
.\collect-prompt-tests.ps1 -Mode Import -RunName frei-01 `
  -PromptId 'geschichte-zugbrief' -Provider gemini `
  -ResponseFile '.\antwort.txt' -ModelLabel 'Tatsächlich sichtbare Bezeichnung'
.\collect-prompt-tests.ps1 -Mode Evaluate -RunName frei-01
```

Der Import übernimmt keine erfundene Erzeugungszeit: `generatedAt` bleibt unbekannt, `importedAt` hält den Import fest. Auch importierte Antworten bleiben zunächst ungeprüft. Eine neue importierte Antwort ersetzt für den Bericht den vorherigen Versuch desselben Anbieters, ohne die Historie zu löschen.

## Ablage

Alles liegt privat unter `.tools/prompt-tests/runs/<RunName>/`. `.tools/` ist von Git ausgeschlossen und wird vom Projektserver nicht ausgeliefert.

- `run.json`: eingefrorene Aufgaben und Prompts.
- `tasks/<ID>.json`: Aufgabe, vollständige Prompts und Antworten, Versuche, Status, Modellbeobachtungen vor und nach der Antwort, Zeitpunkte, Qualitätsmerkmale und Analysen.
- PNG-Dateien: Browserbelege übernommener Antworten.
- `reports/auswertung.md`: lesbarer Bericht mit Abdeckung und Punktwerten nach Anbieter, Prüfstatus, Textsorte und Rechenstand.
- `reports/auswertung.json`: dieselbe Auswertung mit Prüffällen und Modellbeobachtungen, ohne Antworttexte.

Ein erneuter Bericht aktualisiert nur die beiden Berichtsdateien. Textänderungen ohne passende Neuanalyse werden anhand einer SHA-256-Prüfsumme erkannt. `Evaluate` berechnet vorhandene übernommene Antworten mit dem aktuellen Anwendungsstand erneut; es bewahrt keine Historie früherer Analysewerte. Für einen Vorher-/Nachher-Vergleich die bisherigen Analysen deshalb vorher separat sichern.

## Automatik und Inhaltskontrolle

Ein fertiges Antwortsignal ist noch kein Nachweis für eine erfüllte Schreibaufgabe. Automatisch erfasste Antworten erhalten `unreviewed`. Mögliche Ablehnungen sowie Antworten unter 400 oder über 500 Wörtern erhalten zusätzliche Prüfhinweise. Es wird mit derselben Wortzerlegung wie in der Anwendung gezählt, die von der Zählung des Anbieters abweichen kann.

Texte mit solchen Hinweisen bleiben gespeichert und werden weiterhin analysiert, fließen aber nicht in die Mittelwerttabellen ein. Das gilt auch nach einer manuellen Übernahme. Ungeprüfte Antworten ohne Hinweise werden ausdrücklich getrennt von geprüften Antworten aufgeführt. Die Qualitätsprüfung wird beim Bericht aus den aktuellen Texten erneut berechnet.

Die Musterprüfung ist bewusst nur eine Hilfe: Sie kann eine Ablehnung übersehen oder eine Äußerung innerhalb einer Geschichte markieren. Vollständigkeit, passende Textsorte, Fakten und tatsächliche Auftragserfüllung müssen bei `Review` kontrolliert werden. Mit `s` verwerfen, statt eine unpassende Antwort als erfolgreichen Test zu behandeln. Es gibt keine automatische Neugenerierung bei Ablehnungen oder Wortzahlabweichungen.

## Was wir daraus lernen können

Der Bericht zeigt, welche Werte frei erzeugte Texte unterschiedlicher Textsorten erhalten. **Ohne gesichert menschliche Vergleichstexte misst er keine Erkennungsgenauigkeit oder Fehlalarmrate.** Antworten auf denselben Prompt sind keine unabhängigen Themenstichproben.

Die sichtbaren Modellbezeichnungen vor und nach der Antwort werden gespeichert und im Bericht gezeigt. Sie belegen keine exakte Modellversion. Auch SynthID bleibt eine Prüfung öffentlicher Referenzschlüssel und kein verlässlicher Nachweis produktiver Gemini-Wasserzeichen. Keine Analysegewichte oder Schwellen werden durch die Sammlung verändert.

## Umsetzung und Prüfung

`scripts/prompt-tests/collection.js` enthält die reinen Datenverträge, Qualitätsmerkmale und Zusammenfassung. `report.js` setzt den Bericht aus zentralen Beschriftungen und `templates/prompt-report.md` zusammen. `run.js` verbindet Dateizugriff, Terminal und die bestehenden Chat-/Analyseadapter unter `scripts/news-tests/`. Der gemeinsame Chatadapter erhält die Antwortliste und Anzeigenamen ausdrücklich; es werden keine Schein-Originalartikel angelegt.

Die Verträge und Grenzfälle sind in `tests/contracts/prompt-tests.test.js` geschützt. `prompt-chat-browser.test.js` prüft beide Anbieteradapter mit einer lokalen Browserfixture einschließlich `pageerror`-Erfassung, Speicherung, Fortsetzung ohne erneuten Versand und die echte lokale Analyse mit beiden Tokenizern. Das ist keine dauerhafte Funktionsgarantie der wechselnden externen Chatoberflächen.
