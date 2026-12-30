# Testtexte sammeln, auswerten und die Textanalyse verbessern

Diese Anleitung ist der gemeinsame Einstieg für beide Testsammlungen. Sie erklärt, welche Dateien benötigt werden, wie man die Sammlungen startet, wo ihre Ergebnisse liegen und wie daraus eine geprüfte Änderung der Textanalyse entstehen kann.

Umgesetzter Stand vom 19.10.2026: Die direkten Aufschläge für Zeichenfolgen-Wiederholung und fehlende Frage-/Ausrufezeichen wurden entfernt. Vergleiche und Grenzen stehen in der [ersten Bewertungsanpassung](reports/scoring-20261019/BEWERTUNG.md) und im [Interpunktionsvergleich](reports/scoring-interpunct-20261019/BEWERTUNG.md). Die folgenden Schritte beschreiben den allgemeinen Ablauf für weitere Änderungen; Sammler übernehmen weiterhin keine Regeln automatisch.

Alle Befehle werden in PowerShell im Projektordner ausgeführt:

```powershell
Set-Location 'C:\Projekte\ki-text-analyzer'
```

`auto-03` und `frei-01` sind unten Beispielnamen für Durchläufe. Für eine Fortsetzung immer denselben Namen verwenden; für eine neue Sammlung einen neuen Namen. Ein neuer Name allein erzeugt bei den Schreibaufgaben noch keine neuen Themen.

## 1. Welche Sammlung macht was?

| Sammlung              | Eingabe                                                          | Ergebnis bei vollständigem Lauf                                           | Zweck                                                         |
| --------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Nachrichten/RSS       | Zufällig ausgewählte aktuelle Artikel von vier Nachrichtenseiten | Bei zehn Artikeln je Quelle: bis zu 40 Originale und 80 KI-Umschreibungen | Original und Umschreibung desselben Artikels vergleichen      |
| Freie Schreibaufgaben | Zehn festgelegte Prompts in vier Textsorten                      | Bis zu 20 KI-Texte: zehn von Gemini, zehn von ChatGPT                     | Frei erzeugte Texte prüfen, ohne eine journalistische Vorlage |

Die RSS-Originale sind veröffentlichte Texte mit nicht gesichert menschlicher Herkunft. Die Prompt-Sammlung enthält ausschließlich KI-Texte. Keine der beiden Sammlungen liefert für sich allein eine zuverlässige Mensch/KI-Erkennungsquote.

## 2. Wo liegen die Skripte?

Die drei PowerShell-Einstiege liegen direkt in `C:\Projekte\ki-text-analyzer`:

| Datei                                                | Aufgabe                                                                               | Hilfe                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------- |
| [collect-news-tests.ps1](collect-news-tests.ps1)     | RSS-Artikel sammeln, umschreiben lassen, kontrollieren und analysieren                | `Get-Help .\collect-news-tests.ps1 -Full`   |
| [report-news-tests.ps1](report-news-tests.ps1)       | Berichte aus vorhandenen Nachrichtenanalysen erstellen                                | `Get-Help .\report-news-tests.ps1 -Full`    |
| [collect-prompt-tests.ps1](collect-prompt-tests.ps1) | Schreibaufgaben vorbereiten, Texte erzeugen, kontrollieren, analysieren und berichten | `Get-Help .\collect-prompt-tests.ps1 -Full` |

Die PowerShell-Dateien starten die eigentliche Verarbeitung in diesen Unterordnern:

| Ordner                  | Inhalt                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `scripts/news-tests/`   | RSS-Zugriff, Chat-Erfassung, Dateispeicherung, lokale Analyse und Nachrichtenberichte |
| `scripts/prompt-tests/` | Schreibaufgaben, Datenprüfung, Qualitätsmerkmale, Ablauf und Prompt-Berichte          |
| `templates/`            | Markdown-Vorlagen für die Ergebnisberichte                                            |
| `tests/contracts/`      | Automatisierte Prüfungen der Sammler, Berichte und Chatadapter                        |

Die Prompt-Sammlung verwendet den vorhandenen Chatadapter und die lokale Analyse aus `scripts/news-tests/` mit. Änderungen an den gemeinsamen Chat-Selektoren betreffen deshalb beide Sammlungen.

## 3. Welche Konfiguration gibt es?

| Datei                                                              | Was wird hier eingestellt?                                                                                                                                                                     | Wann wirkt eine Änderung?                                                                                                                                                            |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [config/news-tests.config.json](config/news-tests.config.json)     | RSS-Quellen mit erlaubten Hosts, Artikelalter, Wortgrenzen, Umschreibungsauftrag; außerdem Chat-Anbieter, URLs, Eingabefelder, Antwortfelder, Fertig-Signale, Modellanzeige und Bedienhinweise | RSS-Auswahlregeln und Auftrag werden beim Anlegen eines Runs eingefroren. Chat-Selektoren und Bedienhinweise werden bei jedem Skriptstart aktuell gelesen, auch für bestehende Runs. |
| [config/news-report.config.json](config/news-report.config.json)   | Titel, Spaltenüberschriften und Beschriftungen des Nachrichtenberichts                                                                                                                         | Beim nächsten Bericht                                                                                                                                                                |
| [config/prompt-tests.config.json](config/prompt-tests.config.json) | Zehn Aufgaben mit ID, Titel, Textsorte und Auftrag; gemeinsame Einleitung, minimale/maximale Wortzahl; Beschriftungen des Prompt-Berichts                                                      | Aufgaben und Wortgrenzen werden pro Run eingefroren. Berichtstexte werden beim nächsten Aufruf aktuell gelesen.                                                                      |
| [templates/news-report.md](templates/news-report.md)               | Aufbau und Erläuterungen des Nachrichtenberichts                                                                                                                                               | Beim nächsten Nachrichtenbericht                                                                                                                                                     |
| [templates/prompt-report.md](templates/prompt-report.md)           | Aufbau und Erläuterungen des Prompt-Berichts                                                                                                                                                   | Beim nächsten Prompt-Bericht                                                                                                                                                         |

Aktuelle Grundeinstellungen:

- RSS: höchstens sieben Tage alte Artikel mit 150–2500 Wörtern. Quellen: SPIEGEL, FOCUS, KStA und ARD/Tagesschau. Die gewünschte Anzahl wird mit `-CountPerSource` gewählt, erlaubt sind 1–20, Standard ist 1. Zugangshürden oder fehlende geeignete Artikel können die tatsächliche Anzahl verringern.
- Schreibaufgaben: genau zehn Aufgaben, jeweils 400–500 Wörter. Drei Kurzgeschichten, drei erfundene Erfahrungsberichte, zwei Erklärtexte und zwei Stellungnahmen. Die aktuelle Verarbeitung erwartet zehn Aufgaben; zusätzliche Aufgaben erfordern auch eine entsprechende Codeanpassung.
- Anbieter: Gemini und ChatGPT. Die Prompt-Sammlung verwendet deren Einstellungen ebenfalls aus `config/news-tests.config.json`.
- API-Schlüssel werden nicht benötigt. Exakte Modellversionen sind in den kostenlosen Webchats nicht garantiert.

Bereits gespeicherte Prompts ändern sich beim Bearbeiten der Konfiguration nicht. Für neue Aufgaben oder andere Wortgrenzen einen neuen Run anlegen. Aufgaben und Wortgrenzen eines laufenden Runs nicht nachträglich in dessen JSON-Dateien verändern.

## 4. Voraussetzungen und Start

Benötigt werden Node.js 24 oder neuer, Microsoft Edge, PowerShell und die installierten Projektabhängigkeiten. Einmalig beziehungsweise nach Änderungen an den Abhängigkeiten:

```powershell
npm ci
```

Zum Erzeugen der Antworten ist Internetzugang erforderlich. Die lokale Analyse startet ihren eigenen Server und Browser; `npm start` muss dafür nicht separat laufen. Anmeldung, Captchas und Limits können weiterhin eine Bedienung erfordern. Eine fertige Antwort wird automatisch gespeichert, bleibt aber zunächst ungeprüft.

### Nachrichten automatisch sammeln

Für eine neue größere Sammlung beispielsweise:

```powershell
.\collect-news-tests.ps1 -Automatic -RunName nachrichten-04 -CountPerSource 10
```

Das sammelt bis zu zehn Artikel je Quelle, lässt sie bei beiden Anbietern umschreiben und analysiert anschließend Originale und Antworten lokal. Ein lesbarer Ergebnisbericht muss danach mit `report-news-tests.ps1` separat erstellt werden:

```powershell
.\report-news-tests.ps1 -RunName nachrichten-04
```

Ohne `-Automatic` fordert die RSS-Variante Bestätigungen an. Um nur die Chats einer bestehenden Sammlung fortzusetzen:

```powershell
.\collect-news-tests.ps1 -Mode Chats -Automatic -RunName nachrichten-04
```

### Freie KI-Texte automatisch erzeugen

```powershell
.\collect-prompt-tests.ps1 -RunName frei-01
```

Dieser Befehl bereitet die zehn Aufgaben vor, erfasst Antworten beider Anbieter, analysiert sie lokal und erstellt den Bericht. Die Automatik ist hier Standard; `-Automatic` wird ebenfalls akzeptiert. Mit `-Manual` lassen sich Bestätigungen einschalten.

Nur vorbereiten, ohne Webseiten zu öffnen:

```powershell
.\collect-prompt-tests.ps1 -Mode Prepare -RunName frei-01
```

Nur die Chats fortsetzen:

```powershell
.\collect-prompt-tests.ps1 -Mode Chats -RunName frei-01
```

Bereits übernommene und als gesendet protokollierte Versuche werden nicht automatisch erneut gesendet. Bei einer gespeicherten, aber nicht erkannten Antwort gibt es in beiden Sammlern `-Mode Import`. Die genauen Importbefehle stehen in [TESTTEXTE.md](TESTTEXTE.md) und [PROMPTTESTS.md](PROMPTTESTS.md).

Wird der Chatlauf gestoppt, überspringt `All` die anschließende Analyse. Bereits erfasste Antworten bleiben gespeichert. Nach Fortsetzung mit `Chats` die Analyse ausdrücklich mit `Evaluate` starten.

## 5. Wo liegen Texte und Ergebnisse?

### Nachrichten

```text
C:\Projekte\ki-text-analyzer\.tools\news-tests\runs\auto-03\
    run.json                         Auswahl, Konfiguration und Ereignisse
    articles\<ID>.json              Original, Prompt, Antwortversuche und Analysen
    <ID>-<Anbieter>-<Zeit>.png       Browserbelege
    summary.json                    gespeicherte paarweise Analyseübersicht
    reports\auswertung-all.md       lesbarer Bericht, beide Prüfstatus getrennt
    reports\auswertung-all.json     maschinenlesbarer Bericht
    reports\auswertung-accepted.md  Bericht nur geprüfter Antworten, falls angefordert
```

Die ergänzende manuelle Diagnose des bisherigen Runs liegt unter `.tools/news-tests/runs/auto-03/reports/BEWERTUNG.md`. Sie wird nicht bei jedem Bericht automatisch neu erstellt.

### Frei erzeugte Texte

```text
C:\Projekte\ki-text-analyzer\.tools\prompt-tests\runs\frei-01\
    run.json                        eingefrorene Schreibaufgaben und Prompts
    tasks\<ID>.json                Aufgabe, Antwortversuche, Qualitätsmerkmale und Analysen
    <ID>-<Anbieter>-<Zeit>.png      Browserbelege
    reports\auswertung.md          lesbarer Bericht
    reports\auswertung.json        maschinenlesbarer Bericht
```

Bei der Prompt-Sammlung gibt es keine `summary.json`: Die Zusammenfassung steht in `reports/auswertung.json`. Es gibt dort auch keine menschlichen Originaltexte.

Beide Ablagen sind von Git ausgeschlossen und werden vom Projektserver nicht ausgeliefert. Sie liegen trotzdem nur lokal und brauchen bei wichtigen Ergebnissen eine eigene Sicherung. Die Markdown-Berichte enthalten keine vollständigen Texte; diese stehen ausschließlich in den Artikel- beziehungsweise Aufgabendateien.

## 6. Wie startet man Analyse und Berichte?

**`Evaluate` berechnet Texte neu. `Report` fasst vorhandene Messwerte zusammen.** Eine erneute Berichterstellung allein prüft keinen Text mit geändertem Analysecode.

### Vorhandene Nachrichten auswerten, zum Beispiel auto-03

```powershell
# 1. Ungeprüfte Antworten ansehen: Enter übernimmt, s verwirft, q beendet.
.\collect-news-tests.ps1 -Mode Review -RunName auto-03

# 2. Originale und übernommene Antworten mit dem aktuellen Code analysieren.
.\collect-news-tests.ps1 -Mode Evaluate -RunName auto-03

# 3. Bericht ausschließlich zu geprüften Antworten erstellen.
.\report-news-tests.ps1 -RunName auto-03 -ReviewStatus Accepted -Top 10

# 4. Bericht im Terminal lesen.
Get-Content '.\.tools\news-tests\runs\auto-03\reports\auswertung-accepted.md' -Encoding UTF8
```

Für einen Überblick einschließlich ungeprüfter Antworten `-ReviewStatus All` verwenden oder den Parameter weglassen. Der Bericht trennt die Statusgruppen. Nachrichtenberichte lesen die aktuellen Artikeldateien; eine ältere `summary.json` ist dafür nicht maßgeblich.

### Vorhandene freie Texte auswerten

```powershell
# 1. Antworten lokal kontrollieren.
.\collect-prompt-tests.ps1 -Mode Review -RunName frei-01

# 2. Mit dem aktuellen Code analysieren; der Bericht entsteht automatisch mit.
.\collect-prompt-tests.ps1 -Mode Evaluate -RunName frei-01

# 3. Bericht im Terminal lesen.
Get-Content '.\.tools\prompt-tests\runs\frei-01\reports\auswertung.md' -Encoding UTF8
```

Wenn nur der Prüfstatus geändert wurde und die Analysen bereits aktuell sind:

```powershell
.\collect-prompt-tests.ps1 -Mode Report -RunName frei-01
```

Beim Prompt-Bericht gibt es keinen `-ReviewStatus`-Parameter. Geprüfte und ungeprüfte Antworten stehen in getrennten Gruppen desselben Berichts. Für fachliche Schlussfolgerungen die geprüften Gruppen betrachten.

`Review` bearbeitet in beiden Sammlungen nur `unreviewed`-Antworten. Eine bereits als `accepted` gespeicherte, nachträglich als ungeeignet erkannte Antwort muss gezielt in ihrer Artikel-/Aufgabendatei korrigiert werden: den betroffenen Antwortversuch auf `status: "skipped"` setzen und den Grund beispielsweise in `reviewNote` dokumentieren. Antworttext und Herkunft erhalten, keine anderen Versuche verändern. Anschließend den Bericht neu erstellen. Das ist keine automatische Funktion des Review-Befehls.

## 7. Was muss man tun, damit die Ergebnisse unsere KI-Text-Analyse verbessern?

**Die Sammler trainieren nichts und übernehmen keine Ergebnisse automatisch in die Website.** Sie erzeugen Messdaten. Eine Verbesserung entsteht erst durch eine begründete Codeänderung, die an anderen Texten überprüft wurde.

### Schritt 1: Die Daten inhaltlich prüfen

Mit `Review` jede Antwort auf Auftragserfüllung, Vollständigkeit und passende Textsorte prüfen. Ablehnungen, abgeschnittene Antworten und unpassende Texte verwerfen. Modellbezeichnungen bleiben Beobachtungen ohne garantierte Versionsnummer.

Bei freien Texten werden mögliche Ablehnungen und Wortzahlabweichungen zusätzlich automatisch markiert und aus den Mittelwerttabellen ausgeschlossen, auch bei `accepted`. Die RSS-Variante hat diese zusätzliche Inhalts-/Längenprüfung für Antworten derzeit nicht. Dort muss die Inhaltskontrolle solche Fälle erkennen. Ein Beispiel ist die bereits dokumentierte 15-Wörter-Ablehnung im Run `auto-03`.

Prüfen, wie viele Kombinationen überhaupt vorliegen und welche Quellen oder Textsorten fehlen. Ein hoher Durchschnitt von drei vorhandenen Antworten ersetzt keine vollständige Sammlung.

### Schritt 2: Den aktuellen Stand sichern

`Evaluate` überschreibt die gespeicherten Analysewerte und Berichte. Deshalb vor Änderungen am Analysecode eine Kopie der relevanten Runs außerhalb ihrer Eingabeordner anlegen. Beispiel, wenn beide Runs vorhanden sind:

```powershell
$testSnapshotName = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$testSnapshotDirectory = Join-Path $PWD ('.tools\test-snapshots\' + $testSnapshotName)
New-Item -ItemType Directory -Path $testSnapshotDirectory | Out-Null
Copy-Item -LiteralPath '.\.tools\news-tests\runs\auto-03' `
  -Destination (Join-Path $testSnapshotDirectory 'news-auto-03') -Recurse
Copy-Item -LiteralPath '.\.tools\prompt-tests\runs\frei-01' `
  -Destination (Join-Path $testSnapshotDirectory 'prompt-frei-01') -Recurse
```

Damit bleiben Originaltexte, Antworten, Status und Ausgangswerte zusammen erhalten. Zusätzlich den untersuchten Code-Stand festhalten. Die gespeicherten Analysen enthalten einen `sourceFingerprint`, der den Rechenstand zuordnet. Eine Sicherung auf demselben Laufwerk schützt vor Überschreiben, ersetzt aber keine externe Datensicherung.

### Schritt 3: Menschliche Vergleichstexte und unabhängige Prüfdaten ergänzen

Für frei erzeugte KI-Texte brauchen wir passende, gesichert menschlich verfasste Texte: ähnliche Textsorte, Aufgabe und Länge, mit dokumentierter Herkunft und Erlaubnis zur Nutzung. Ein Nachrichtenartikel ist kein geeigneter alleiniger Vergleich für eine Kurzgeschichte.

Für solche menschlichen Vergleichstexte gibt es derzeit **noch keinen eigenen Sammler oder automatischen Vergleichsbericht**. Bis zu einer entsprechenden Erweiterung lassen sie sich einzeln in der Website analysieren; Herkunft und Ergebnisse müssen separat dokumentiert werden. Ohne diese Kontrolltexte können wir das Verhalten gegenüber KI-Texten untersuchen, aber keine geringere Fehlalarmrate für Geschichten nachweisen.

Bereits zur Regelfindung betrachtete Texte als Entwicklungsdaten behandeln. Für den abschließenden Vergleich neue Artikel beziehungsweise neue Aufgaben und neue menschliche Vergleichstexte zurückhalten. Alle Antworten zum selben Artikel oder Prompt gehören in dieselbe Gruppe. Keine Varianten desselben Themas zwischen Entwicklung und unabhängiger Prüfung verteilen.

### Schritt 4: Eine konkrete Verbesserungshypothese formulieren

In den Nachrichtenberichten Original und Umschreibung paarweise vergleichen; insbesondere Originale mit hohen Werten und KI-Texte mit niedrigen Werten ansehen. In den JSON-Dateien zeigen `analysis.scoreParts` und `reasons`, welche Regeln die Punkte verursachen. Bei Nachrichten liegen diese Werte unter `original.analysis` beziehungsweise `rewrites[].analysis`, bei freien Texten unter `responses[].analysis`.

Bei freien Texten außerdem nach Anbieter, Textsorte, Länge und Prüfhinweisen unterscheiden. Höhere Werte allein sind kein Erfolg: Die Website soll nicht einfach alle formalen Texte hoch bewerten.

Die erste untersuchte Hypothese lautete: „Der Aufschlag für Zeichenfolgen-Wiederholung erhöht fast alle Nachrichtenwerte, ohne Originale von Umschreibungen zu trennen. Wir prüfen eine Variante ohne diesen Aufschlag.“ Diese Variante wurde am 19.10.2026 als Entfernung eines unzureichend begründeten Aufschlags übernommen. Der Vergleich belegt keine bessere Herkunftserkennung; die Grenzen und Ergebnisse stehen in [Bewertungsanpassung](reports/scoring-20261019/BEWERTUNG.md). Für weitere Regeln jeweils eine eigene Hypothese und Prüfung festlegen.

Vor dem Versuch festlegen, welche Gruppen und Kennzahlen verglichen werden. Bestehende Anzeigegrenzen 60 und 78 zunächst beibehalten; nicht nachträglich auf die schönsten Ergebnisse zuschneiden.

### Schritt 5: Eine kleine Codevariante umsetzen und erneut messen

Die folgenden Dateien sind für tatsächliche Verbesserungen relevant:

| Datei                                                                    | Wann ändern?                                                                   |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `src/analysis/scoring.js`                                                | Gewicht oder Auslöseschwelle einer bestehenden Regel verändern                 |
| `src/analysis/metrics.js`                                                | Eine Messgröße verbessern oder ergänzen, etwa eine längenabhängige Betrachtung |
| `src/content/reference-data.js`                                          | Die verwendeten Wort-/Formulierungslisten fachlich ändern                      |
| `src/content/analysis-de.js`, `src/content/de.js`                        | Erklärungstexte an das tatsächlich geänderte Verhalten anpassen                |
| `src/ui/analysis-view.js`                                                | Nur wenn die Anzeige oder ihre Interpretationsbereiche geändert werden sollen  |
| `tests/unit/analysis.test.js`, `tests/fixtures/analysis-scoring-v4.json` | Beabsichtigte Änderungen und unveränderte Grenzfälle absichern                 |

Die Konfiguration der Sammler verändert keine Score-Gewichte. Möglichst nur eine begründete Regel pro Variante ändern. Erwartete Testwerte nur für die bewusst geänderten Fälle aktualisieren und den Grund festhalten; Tests nicht pauschal auf neue Werte umschreiben.

Nach der Codeänderung dieselben gespeicherten Texte erneut analysieren, ohne neue Chat-Antworten zu erzeugen:

```powershell
.\collect-news-tests.ps1 -Mode Evaluate -RunName auto-03
.\report-news-tests.ps1 -RunName auto-03 -ReviewStatus Accepted -Top 10
.\collect-prompt-tests.ps1 -Mode Evaluate -RunName frei-01
```

Alte Berichte aus der Sicherung mit den neuen Berichten vergleichen. Zusätzlich für strittige Fälle die Beiträge der einzelnen Regeln in den alten und neuen Datensätzen ansehen. Die vorhandenen Skripte erstellen **keinen automatischen Vorher-/Nachher-Differenzbericht** und treffen keine Übernahmeentscheidung.

### Schritt 6: Unabhängig prüfen und erst dann übernehmen

Die Variante mit den zuvor zurückgehaltenen Texten vergleichen. Dort ebenfalls Ausgangsstand und Variante auf genau denselben Texten ausführen und beide Stände sichern. Betrachtet werden:

- Wie oft gesichert menschliche Kontrolltexte die festen Auffälligkeitsgrenzen erreichen.
- Wie oft KI-Texte darüber liegen und wie viele darunter bleiben.
- Bei RSS-Paaren: ob sich der Abstand verbessert, ohne nur alle Werte zu verschieben. Originale bleiben eine Kontrollgruppe mit ungesicherter Autorenschaft.
- Ob eine Textsorte, Quelle oder Längengruppe deutlich schlechter wird.
- Welche Antworten ausgeschlossen wurden und ob die Abdeckung vergleichbar bleibt.

Kleine Gruppen liefern vorläufige Hinweise. Widersprüchliche Ergebnisse rechtfertigen keine Übernahme. Insbesondere ist „mehr KI-Texte über 60 Punkten“ allein kein Erfolg, wenn gleichzeitig mehr menschliche Texte dort landen.

Nur eine nachvollziehbar bessere Variante in die Anwendung übernehmen, Änderungen und Grenzen dokumentieren und die Projektprüfungen ausführen:

```powershell
npm run check
npm test
npm run test:browser
```

Erst nach bestandenem Vergleich und erfolgreichen Prüfungen gehört die Änderung in einen regulären Commit und die Veröffentlichung der Website. Die privaten Testtexte werden dabei weiterhin nicht veröffentlicht. Ein vollständiges Nachtrainieren eines Modells ist für diesen Ablauf weder vorgesehen noch nötig.

## ROC und Schwellenwerte

[Historische Paare vergleichen und private Texte lokal neu bewerten](AUSWERTUNG.md)
