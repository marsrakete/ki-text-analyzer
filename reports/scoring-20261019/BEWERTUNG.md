# Bewertungsanpassung vom 19.10.2026

## Übernommene Änderung

`src/analysis/scoring.js` vergibt keine zusätzlichen zwei Punkte mehr, wenn ein Text mindestens 150 Wörter hat und seine Vier-Zeichen-Wiederholungsrate über 0,2 liegt. Die reine Wiederholungsmetrik, ihre Detailanzeige und ihr Beitrag zur beschreibenden Redundanz-Teilbewertung bleiben erhalten. Wortwiederholungen und andere Regeln werden unverändert berechnet.

Der bisherige Beitrag traf im Entwicklungsdatensatz `auto-03` alle 40 Nachrichtenoriginale. Damit wirkte er fast wie eine Verschiebung der Skala statt wie ein unterscheidendes Signal. Die Änderung wird als Entfernung eines unzureichend begründeten Aufschlags übernommen, nicht als neue Kalibrierung oder nachgewiesene Verbesserung der Herkunftserkennung.

## Vergleichsmethode und Sicherung

Vor dem Eingriff wurden der vollständige lokale `src/`-Stand und 128 Testtexte mit ihren Ausgangswerten unter `.tools/scoring-change-20261019/` gesichert. Die private `baseline.json` enthält die Vergleichstexte; `before-src/` enthält die ausführbare alte Analyse. Die ursprünglichen RSS-Dateien, ihre Prüfstatus und vorhandenen Analysewerte wurden nicht überschrieben. Eine freie Prompt-Sammlung lag zum Prüfzeitpunkt nicht vor.

Jeder Text wurde mit der alten gesicherten und der neuen tatsächlichen Analysefunktion berechnet. Folgende Eigenschaften wurden für alle 128 Einträge automatisch verglichen:

- Alle Textmetriken einschließlich Zeichenfolgen-Wiederholung sind identisch.
- Teilbewertungen, Aussagekraft und Begründungen bleiben identisch.
- Aus den Score-Beiträgen verschwindet ausschließlich der betreffende Zwei-Punkte-Beitrag.
- Der neue Gesamtwert ergibt sich aus den verbleibenden Beiträgen mit unveränderter Rundung und Begrenzung auf 5–95.
- Der Gesamtwert sinkt um höchstens zwei Punkte und steigt nie. 126 Einträge erhalten zwei Punkte weniger; zwei bleiben unverändert.

Die vollständigen textfreien Messdaten stehen in [comparison.json](comparison.json). Derselbe Text kann in mehreren Runs vorkommen; die 128 Einträge sind keine 128 unabhängigen Stichproben. Der Bericht enthält weder Antworttexte noch Artikeltitel.

## Ergebnisse im Entwicklungsdatensatz auto-03

Eine bekannte Gemini-Ablehnung mit 15 Wörtern wird aus den folgenden Mittelwerten ausgeschlossen, aber in den Messdaten erhalten. Die übrigen Antworten tragen den gespeicherten Status `accepted`; eine erneute vollständige Faktenprüfung wurde nicht durchgeführt.

| Gruppe                               | Anzahl | Mittelwert vorher | Mittelwert nachher | Mindestens 60 vorher → nachher | Mindestens 78 vorher → nachher |
| ------------------------------------ | -----: | ----------------: | -----------------: | ------------------------------ | ------------------------------ |
| Nachrichtenoriginale                 |     40 |             63,10 |              61,10 | 31 → 30                        | 0 → 0                          |
| ChatGPT-Umschreibungen               |     26 |             69,81 |              67,81 | 24 → 22                        | 4 → 3                          |
| Gemini-Umschreibungen ohne Ablehnung |     26 |             69,38 |              67,46 | 24 → 22                        | 3 → 2                          |

Die mittlere gepaarte Differenz bleibt bei ChatGPT +7,08 Punkte. Bei Gemini verändert sie sich von +6,65 auf +6,73. Die Zahl der höher als ihr Original bewerteten Umschreibungen bleibt 21/26 beziehungsweise 23/26. Das sind Rangfolgen innerhalb von Paaren, keine Erkennungsquoten.

Die festen Anzeigegrenzen 60 und 78 bleiben unverändert. An ihnen sinkt auch die Zahl auffälliger KI-Umschreibungen. Der Vergleich beweist deshalb ausdrücklich keine verbesserte Trefferquote. Er bestätigt lediglich die eng begrenzte Wirkung der entfernten Regel.

## Zusätzliche vorhandene Läufe

| Run            | Originale | Originalmittel vorher → nachher | Antworten und gespeicherter Prüfstatus |
| -------------- | --------: | ------------------------------- | -------------------------------------- |
| auto-01        |         4 | 70,00 → 68,00                   | 4 ChatGPT und 4 Gemini, ungeprüft      |
| auto-02        |         4 | 68,50 → 66,50                   | 4 ChatGPT und 4 Gemini, ungeprüft      |
| pilot-20261014 |         4 | 61,50 → 59,50                   | 3 ChatGPT und 4 Gemini, geprüft        |

Auch dort bleiben die gepaarten Differenzen unverändert. Abzüglich exakter Textduplikate gegenüber `auto-03` enthalten die zusätzlichen Läufe insgesamt 32 verschiedene weitere Texte, darunter neun Originaltexte. Inhaltliche Nähe oder gleiche Themen wurden damit nicht ausgeschlossen. Diese kleinen Bestandsstichproben sind keine im Voraus reservierte, unabhängige Kontrollgruppe; besonders die ungeprüften Antworten dienen nur zur technischen Gegenprobe.

Veröffentlichte Originalartikel bleiben Texte mit ungesicherter menschlicher Autorenschaft. Es liegen keine passenden gesichert menschlichen Kontrolltexte und keine bestätigte Modellversionszuordnung vor. Diese Einschränkungen bleiben offen und werden nicht durch die Korrektur gelöst.

## Regression und Anzeige

Die aktuelle Score-Fixture `tests/fixtures/analysis-scoring-v3.json` wurde aus der unveränderten v2-Fixture abgeleitet: nur der entfernte Beitrag und der daraus unabhängig neu aufsummierte, begrenzte Gesamtwert wurden angepasst. Die ursprünglichen v1-/v2-Fixtures bleiben erhalten. Alle übrigen Messwerte werden weiterhin gegen die ursprünglichen Fixtures geprüft.

Ein neuer Grenzfalltest variiert die frühere Wiederholungsschwelle bei 0, 79, 80, 149, 150 und 240 Wörtern: Das Gesamt-Scoring darf durch diese Messgröße allein nicht mehr verändert werden. Gleichzeitig bleibt die Redundanz-Teilbewertung von der Messgröße abhängig. Ein Browsertest prüft den neuen Punktwert, den fehlenden Beitrag in der Aufschlüsselung, die erhaltene Detailmetrik und beide automatischen SynthID-Prüfungen.

## Abgeschlossene Prüfungen

Abgeschlossene Projektprüfungen: `npm run check` erfolgreich, `npm test` mit 83 bestandenen Tests und `npm run test:browser` mit neun bestandenen Edge-Tests bei Exitcode 0. Nach den erfolgreichen Browserfällen blieb unter Windows der eigens gestartete Testserver im Beenden hängen; dieser Prozess wurde gezielt beendet, danach schloss der Testlauf erfolgreich ab. Die ursprünglichen 128 Texte und ihre gespeicherten Prüfstatus wurden zusätzlich gegen die Sicherung verglichen und sind unverändert.

## Vorhandene Sammlungen mit dem neuen Stand anzeigen

Die gespeicherten alten Runs bleiben als Ausgangsstand erhalten. `Report` allein würde weiterhin diese alten Messwerte zusammenfassen. Nach einer eigenen Sicherung lassen sich die Arbeitskopien bei Bedarf aktualisieren:

```powershell
.\collect-news-tests.ps1 -Mode Evaluate -RunName auto-03
.\report-news-tests.ps1 -RunName auto-03 -ReviewStatus Accepted -Top 10
```

Die bekannte Ablehnung ist im Original-Run weiterhin unverändert gespeichert. Sie muss vor einer fachlichen Auswertung gezielt verworfen werden; die Anleitung dazu steht in [TESTSAMMLUNGEN.md](../../TESTSAMMLUNGEN.md).

Die Änderung ist im lokalen App-Code umgesetzt. Veröffentlichung oder Push sind ein separater Schritt. Für weitere Anpassungen bleiben neue Aufgaben, passende menschliche Vergleichstexte und ein vorab festgelegter unabhängiger Vergleich erforderlich.
