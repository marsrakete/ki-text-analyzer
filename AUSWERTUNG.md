# Testläufe vergleichen

## Historischer Vergleich vom 30.12.2026

Aus dem Projektverzeichnis mit Node.js 24 ausführen. Die Ausgabe enthält ROC-Koordinaten und alle ganzzahligen Scoregrenzen von 0 bis 100.

```powershell
node scripts/evaluate-corpus.js
```

Ohne Parameter liest der Befehl die gespeicherten Werte „after“ aus [dem Interpunktionsvergleich](reports/scoring-interpunct-20261019/comparison.json) vom 19.10.2026. Nur der Entwicklungslauf auto-03 zählt. Die 15 Wörter lange Ablehnung ist ausgeschlossen. Die beiden Anbieter haben dieselben 26 Artikel bearbeitet. Von 40 Originalen verbleiben deshalb 26 für den direkten Vergleich. Die übrigen 14 gehen hier nicht ein.

| Score ab | Originale | ChatGPT | Gemini |
| ---: | ---: | ---: | ---: |
| 55 | 19 | 22 | 25 |
| 60 | 10 | 21 | 21 |
| 65 | 2 | 16 | 12 |
| 70 | 0 | 6 | 3 |
| 78 | 0 | 0 | 0 |

Jede Spalte hat 26 Texte. Bei 21 ChatGPT- und 22 Gemini-Umschreibungen lag der Wert über dem des zugehörigen Originals. Gleichstände gab es hierbei keine. Die AUC beträgt 0,783 für ChatGPT und 0,784 für Gemini. Die AUC vergleicht jede Umschreibung mit allen 26 Originalen, mit halbem Gewicht für Gleichstände. Die Paarauswertung vergleicht jeweils nur denselben Artikel.

Die Nachrichtenoriginale sind journalistisch veröffentlicht, ihre Entstehung ist ungeprüft. Der Anteil oberhalb einer Grenze ist daher keine bestätigte Fehlalarmquote. Die Sammlung wurde bereits zur Entwicklung benutzt. Aus diesem Vergleich lässt sich keine allgemein optimale Schwelle ableiten.

## Private Texte erneut auswerten

Die folgenden Beispiele setzen vorhandene lokale Sammlungen voraus. Ergebnisse bleiben in dem bereits von Git ausgeschlossenen Verzeichnis .tools. Verwende für jede Messung ein neues Ausgabeziel.

```powershell
node scripts/evaluate-corpus.js .tools/news-tests/runs/auto-03/articles |
  Out-File -Encoding utf8 .tools/nachrichten-aktuell.json

node scripts/evaluate-corpus.js .tools/prompt-tests/runs/frei-01/tasks .tools/kontrolle.json |
  Out-File -Encoding utf8 .tools/frei-aktuell.json
```

Ein Verzeichnis darf nur Artikel- oder Aufgabendateien des [Sammlers](TESTSAMMLUNGEN.md) enthalten. Der lokale Modus berechnet die Kennzahlen mit dem aktuellen Analyzer. Er berücksichtigt Antworten mit Status accepted, Anbieter, Modellangabe und Zeitstempel. Ausgeschlossene Antworten und Antworten unter 20 durch Leerraum getrennten Einheiten werden übersprungen. Diese Längenregel ersetzt keine Sichtprüfung auf Ablehnungen. Pro Gruppe und ID ist nur eine Antwort zulässig. Doppelte Texte nach NFC- und Leerraumnormalisierung führen zum Abbruch. Die Gruppierung übernimmt Anbieter und Modellangabe aus den Dateien. Eine Modellversion wird nicht geraten.

Für freie Aufgaben dient eine separate JSON-Liste als Kontrollgruppe. Jedes Objekt braucht die Felder kind mit Wert human, eindeutige id, language mit Wert de, ganzzahliges Publikationsjahr year vor 2022, genaue Quellenangabe source, vollständigen text und verified mit Wert true. Diese Bestätigung setzt eine manuelle Prüfung der ursprünglichen Fassung voraus. Das Skript kann die Herkunft nicht selbst belegen.

Vergleiche gleichartige Textsorten und ähnliche Längen in getrennten Läufen. Reserviere neue Themen vorab für die abschließende Prüfung. Die Ergebnisdatei enthält Zahlen und Gruppenbezeichnungen ohne Textpassagen. Sie enthält auch Einzelwerte als ROC-Grenzen und sollte privat bleiben.

## Ausgabe lesen

- referenceN und generatedN geben die Gruppengrößen an. Bei paarweisen Vergleichen sind nur zugeordnete Originale enthalten.
- metrics.score.cutoffs enthält die Anzahlen ab der jeweiligen Grenze einschließlich des Grenzwerts.
- points liefert die ROC-Koordinaten referenceRate und generatedRate. Der erste Punkt mit threshold gleich null im JSON liegt oberhalb aller beobachteten Werte.
- auc misst die Trennung für höhere Werte in der generierten Gruppe. Ein Wert unter 0,5 kann auf die umgekehrte Richtung hindeuten. Die Gruppentrennung ist keine Wahrscheinlichkeit für die Herkunft eines einzelnen Textes.
- Im lokalen Modus gibt es zusätzlich Einzelanalysen für Länge, Satzrhythmus, Wortschatz, Funktionswörter, Formulierungen, Übergänge, wiederholte Wortfolgen und Rhetorik je 100 Wörter. Diese univariaten Vergleiche messen keinen zusätzlichen Nutzen gegenüber dem Gesamtscore.
