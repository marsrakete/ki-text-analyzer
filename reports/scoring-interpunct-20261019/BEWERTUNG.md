# Zweite Bewertungsanpassung: Interpunktion

Stand: 19.10.2026. Dieser Vergleich beginnt **nach** der ersten Anpassung, die den Zwei-Punkte-Aufschlag für Zeichenfolgen-Wiederholung entfernt hat. Deren ursprüngliche Zahlen stehen separat unter [scoring-20261019](../scoring-20261019/BEWERTUNG.md).

## Änderung und Begründung

Ein Text mit mehr als 180 Wörtern erhielt bisher vier zusätzliche Punkte im Gesamtwert, wenn er weder Fragen noch Ausrufe enthielt. Auch die Begründung bezeichnete einen solchen Text als „stark geglättet“.

Das Ausbleiben von Frage- und Ausrufezeichen gehört jedoch zu vielen sachlichen Texten. Im Entwicklungsdatensatz `auto-03` trifft die Regel 29 von 40 Originalen, 19 von 26 ChatGPT-Umschreibungen und 23 von 26 Gemini-Umschreibungen ohne die bekannte Ablehnung. Die Regel misst hauptsächlich den sachlichen Stil und ist als direkter Herkunftshinweis unzureichend begründet.

Deshalb entfällt dieser direkte Vier-Punkte-Aufschlag samt zugehörigem Beitrag und Begründung. Frage- und Ausrufezeichen werden weiterhin gezählt und angezeigt. Auch die **beschreibende Stil-Teilbewertung** bleibt unverändert: Dort kann die Abwesenheit bei langen Texten weiterhin fünf Punkte zum formalen Stil beitragen. Diese Teilbewertung wird nicht zum Gesamtwert addiert.

Andere Regeln, Messgrößen, Aussagekraft, Anzeigegrenzen und SynthID-Prüfungen werden nicht verändert. Die Änderung entfernt einen sachlich schwachen direkten Aufschlag; sie ist keine statistisch kalibrierte Verbesserung der KI-Erkennung.

## Sicherung und Vergleich

Der vollständige v3-Quellstand und die 128 Vergleichstexte mit ihren damaligen Werten sind unter `.tools/scoring-interpunct-20261019/` gesichert. `before-src/` enthält die ausführbare vorige Analyse, `baseline.json` die privaten Vergleichstexte. Die ursprünglichen Sammlungen werden nicht überschrieben.

Alle 128 Texte wurden mit der tatsächlichen alten und neuen Implementierung berechnet. Dabei wurden geprüft:

- Alle Textmetriken, Teilbewertungen und Aussagekraftwerte bleiben identisch.
- In der Aufschlüsselung fehlt ausschließlich „Sehr glatte Interpunktion“.
- Aus den Begründungen verschwindet ausschließlich die zugehörige Aussage über fehlende Fragen und Ausrufe.
- Der neue Gesamtwert entspricht den verbliebenen Beiträgen mit unveränderter Rundung und Begrenzung.
- 102 Einträge erhalten genau vier Punkte weniger, 26 bleiben unverändert. Kein Wert steigt.

Die textfreien Einzelwerte, Gruppen, Paardifferenzen und vollständigen Quell-Fingerabdrücke stehen in [comparison.json](comparison.json). Die 128 Einträge enthalten Duplikate zwischen Runs und sind keine 128 unabhängigen Stichproben.

## auto-03: Wirkung gegenüber dem vorherigen Stand

Die bekannte 15-Wörter-Ablehnung von Gemini wird aus den folgenden Mittelwerten und Paardifferenzen ausgeschlossen. Sie bleibt in den ursprünglichen Dateien und in den vollständigen Vergleichsdaten erhalten. Die übrigen Antworten haben den gespeicherten Status `accepted`; eine erneute vollständige Faktenprüfung erfolgte nicht.

| Gruppe                               | Anzahl | Mittelwert vorher | Mittelwert nachher | Mindestens 60 vorher → nachher | Mindestens 78 vorher → nachher |
| ------------------------------------ | -----: | ----------------: | -----------------: | ------------------------------ | ------------------------------ |
| Nachrichtenoriginale                 |     40 |             61,10 |              58,20 | 30 → 16                        | 0 → 0                          |
| ChatGPT-Umschreibungen               |     26 |             67,81 |              64,88 | 22 → 21                        | 3 → 0                          |
| Gemini-Umschreibungen ohne Ablehnung |     26 |             67,46 |              63,92 | 22 → 21                        | 2 → 0                          |

Der mittlere paarweise Abstand sinkt bei ChatGPT von +7,08 auf +6,77 und bei Gemini von +6,73 auf +5,81. Die Zahl der gegenüber ihrem Original höher bewerteten Umschreibungen bleibt bei ChatGPT 21/26 und sinkt bei Gemini von 23/26 auf 22/26. Die Entfernung verbessert also nicht alle Vergleichskennzahlen.

Bei der festen Grenze 60 werden deutlich weniger Originale als auffällig eingeordnet, aber auch je eine KI-Umschreibung weniger. Bei 78 erreicht keine der betrachteten KI-Umschreibungen mehr die höchste Kategorie. Diese Auswirkungen werden nicht durch nachträgliches Verschieben der Grenzen verdeckt.

Originale mit journalistischer Quelle sind keine nachweislich rein menschlichen Texte. Die Zahlen sind keine Fehlalarm- oder Erkennungsquoten. Eine freie Prompt-Sammlung und passende gesichert menschliche Kontrolltexte liegen weiterhin nicht vor.

## Weitere Bestandsläufe

| Run            | Originale | Originalmittel vorher → nachher | Antworten                             |
| -------------- | --------: | ------------------------------- | ------------------------------------- |
| auto-01        |         4 | 68,00 → 64,00                   | Je vier ChatGPT und Gemini, ungeprüft |
| auto-02        |         4 | 66,50 → 62,50                   | Je vier ChatGPT und Gemini, ungeprüft |
| pilot-20261014 |         4 | 59,50 → 57,50                   | Drei ChatGPT und vier Gemini, geprüft |

In diesen zusätzlichen Läufen bleiben die paarweisen Abstände überwiegend gleich; beim geprüften Gemini-Piloten sinkt der Mittelwert des Abstands um einen Punkt. Die Bestandsläufe wurden nicht vorab als unabhängige Kontrollgruppe reserviert. Ungeprüfte Antworten dienen nur als technische Gegenprobe.

## Regression und Anzeige

Die erwarteten Werte in `tests/fixtures/analysis-scoring-v4.json` wurden unabhängig aus der v3-Fixture abgeleitet: ausschließlich den entfernten Beitrag streichen und den Gesamtwert aus den verbliebenen Beiträgen neu berechnen. Die älteren Fixtures bleiben unverändert als Historie erhalten.

Ein eigener Grenzfalltest prüft 0, 79, 80, 149, 150, 180, 181 und 240 Wörter mit unterschiedlichen Frage-/Ausrufzahlen. Der Gesamtwert, seine Beiträge und Begründungen dürfen allein wegen dieser Zahlen nicht mehr variieren. Ein weiterer Vergleich stellt sicher, dass die beschreibende Stil-Teilbewertung erhalten bleibt. Der Browsertest prüft den v4-Punktwert, die fehlenden pauschalen Beiträge, die sichtbaren Detailmetriken und beide SynthID-Prüfungen.

## Abgeschlossene Prüfungen

`npm run check` ist erfolgreich. `npm test` meldet 84 bestandene Tests; `npm run test:browser` meldet neun bestandene Edge-Tests bei Exitcode 0, einschließlich der drei Viewports 390, 768 und 1280 Pixel. Der eigens gestartete Testserver wurde nach Abschluss aller Browserfälle unter Windows gezielt beendet, damit die Testprozess-Bereinigung abschließt. Alle 128 ursprünglichen Texte und ihre gespeicherten Prüfstatus wurden mit der Sicherung verglichen und sind unverändert.

## Konsequenz für weitere Änderungen

Damit sind zwei direkte, weitgehend allgemeine Aufschläge entfernt. Weitere Gewichtänderungen sollten nicht auf derselben kleinen Nachrichtensammlung optimiert werden. Dafür fehlen vor allem die tatsächlich durchgeführte freie Prompt-Sammlung, passende menschliche Vergleichstexte und neue, vorab zurückgehaltene Prüfdaten.

Die ursprünglichen Runs enthalten weiterhin ihre alten Analysewerte. Für Berichte mit dem neuen App-Stand müssen nach Sicherung `Evaluate` und anschließend der Bericht erneut ausgeführt werden, wie in [TESTSAMMLUNGEN.md](../../TESTSAMMLUNGEN.md) beschrieben. Das reine Erstellen eines Berichts berechnet keine neuen Werte.

Die Anpassung betrifft den lokalen App-Code. Push und Veröffentlichung sind nicht Bestandteil dieses Schritts.
