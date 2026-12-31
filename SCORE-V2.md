# Score V2

Die App berechnet denselben Musterwert für Einzeltexte, den A/B-Vergleich und auswertbare Passagen. Für die eingeschränkte Aussagekraft kurzer Texte gelten zusätzliche Regeln. Der Wert beschreibt Ähnlichkeiten mit untersuchten Umschreibungen. Er gibt keine Wahrscheinlichkeit für eine bestimmte Autorschaft an.

## Berechnung

Die logistische Regression wurde mit 78 historischen Originalen und je einer ChatGPT- und Gemini-Umschreibung pro Original angepasst. Zwei Gruppen mit verweigerter Antwort wurden ausgeschlossen. Standardisierung über 234 Texte, L2-Regularisierung mit C = 0,1 und ausgeglichene Klassengewichte. Positive Koeffizienten erhöhen bei sonst gleichen Messwerten den Index. Die Kombination ist entscheidend.

| Merkmal | Mittel | Standardabweichung | Koeffizient |
|---|---:|---:|---:|
| Anteil Funktionswörter | 0,37595 | 0,03181 | −0,67728 |
| Anteil Wörter bis drei Zeichen | 0,31909 | 0,03156 | −0,43602 |
| Mittlere Wortlänge | 6,40462 | 0,40764 | +0,25637 |
| Standardabweichung der Satzlängen geteilt durch ihren Mittelwert | 0,52271 | 0,13484 | −0,49201 |
| Natürlicher Logarithmus der Wortzahl | 5,98937 | 0,70034 | +0,33110 |

Jeder Beitrag ist das Produkt aus Koeffizient und standardisierter Abweichung vom Mittel. Der Rohwert entspricht 50 plus der Summe dieser Beiträge mal 9,5 / (0,7447889575629418 − 0,24285986067376727). Der Nenner entspricht dem Abstand zwischen dem empirischen 90. Perzentil der Modellwerte der Trainingsoriginale und dem Achsenabschnitt. So wird die gewählte Modellgrenze vor Kurztextkorrektur auf 59,5 abgebildet und auf 60 gerundet. Die exakten Konstanten stehen in [scoring.js](src/analysis/scoring.js).

Unter 50 Wörtern ist 50 ein Platzhalter. Bei 50 bis 79 Wörtern bleiben 45 % der Abweichung von 50 erhalten, bei 80 bis 149 Wörtern 70 %. Anschließend wird ganzzahlig gerundet und auf 5 bis 95 begrenzt. Die übrigen Interpretationsgrenzen 35 und 78 sind Orientierungshilfen. Stilprofile, technische Zeichen, Rhetorik und Wasserzeichen erhalten keine eigenen Punkte.

## Prüfung auf getrennten Artikelgruppen

Anzahl der Texte mit mindestens 60 Punkten. In jeder Zeile gibt es gleich viele Originale und Umschreibungen je Anbieter.

| Stichprobe | Version | Original | ChatGPT | Gemini |
|---|---|---:|---:|---:|
| 20 zurückgehaltene historische Gruppen | V1 | 7 | 12 | 10 |
| 20 zurückgehaltene historische Gruppen | V2 | 2 | 12 | 8 |
| 97 journalistische Gruppen | V1 | 46 | 64 | 52 |
| 97 journalistische Gruppen | V2 | 13 | 48 | 49 |

Drei journalistische Gruppen mit Verweigerungen wurden ausgeschlossen. Die Zahl der Fehlalarme sinkt, gleichzeitig bleiben mehr Umschreibungen unter 60. Die Stichproben sind klein und gezielt ausgewählt. Die historischen Originale dienen als menschliche Referenz ohne gesicherten Autorschaftsnachweis. Frei generierte Texte wurden nicht getestet. Ergebnisse aus älteren Berichten sind versionsgebunden. V1 bleibt als buildScoresV1 für Regressionstests erhalten.
