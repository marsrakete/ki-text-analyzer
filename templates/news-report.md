# {{title}}

Durchlauf: **{{runName}}** · Erstellt: {{generatedAt}} · Statusfilter: **{{filter}}**

{{sourceNotice}}

## Vollständigkeit

{{coverage}}

Eine Kombination entspricht einem Originalartikel und einem Anbieter. Antwortversuche zählen einschließlich ihrer Historie; je Kombination fließt nur die zuletzt gespeicherte übernommene Antwort ein. Erst danach wird der Statusfilter angewendet. Dadurch werden Mehrfachantworten nicht mehrfach gewichtet.

## Vergleich je Anbieter und Prüfstatus

{{groups}}

Die Originalmittelwerte stammen jeweils aus denselben Artikelpaaren wie die KI-Mittelwerte. „KI höher %“ ist der Anteil positiver Punktdifferenzen innerhalb dieser Paare, **keine Erkennungsquote**. Delta ist KI-Punktwert minus Original-Punktwert. Geprüfte und ungeprüfte Antworten sowie verschiedene dokumentierte Rechenstände werden getrennt ausgewiesen. „Stand“ ist der verkürzte Fingerabdruck des verwendeten Analysecodes; vollständig steht er im JSON-Bericht.

## Verteilungen und Überschneidung

{{ranges}}

Der gemeinsame Wertebereich ist der Schnitt der beobachteten Min–Max-Bereiche. Er zeigt eine mögliche Überschneidung, misst aber weder deren Häufigkeit noch eine statistische Verteilungsüberlappung. Auch getrennte Bereiche in einer kleinen Stichprobe beweisen keine zuverlässige Erkennung.

## Textlängen

{{lengths}}

Das Wortverhältnis ist die Länge der Umschreibung geteilt durch die Länge ihres Originals. Die Pearson-Korrelation vergleicht dieses Verhältnis mit der Punktdifferenz. Bei weniger als drei Paaren oder konstanter Länge/Differenz bleibt sie leer. Sie beschreibt einen Zusammenhang innerhalb dieser Stichprobe, keine Ursache.

## Größte Punktdifferenzen

{{largest}}

## Kleinste Punktdifferenzen

{{smallest}}

Diese Beispiele sind keine bestätigten Treffer oder Fehler. „Kleinste“ kann auch positive Unterschiede enthalten, wenn alle Umschreibungen höher bewertet wurden.

## Modellangaben

{{models}}

Eine sichtbare Bezeichnung ist kein gesicherter Versionsnachweis. Die Anbieter können im kostenlosen Chat Modelle wechseln. Mehrere Bezeichnungen innerhalb einer Gruppe sind bei der Interpretation zu beachten.

## Datenhinweise

{{issues}}

## Fachliche Grenzen

- Die Originale sind veröffentlichte Artikel, keine nachweislich menschliche Kontrollgruppe.
- Die Ergebnisse gelten für Umschreibungen der gewählten Artikel, nicht automatisch für frei erzeugte Texte oder andere Textsorten.
- Ungeprüfte Antworten können unvollständig, sachlich falsch oder ungeeignet sein. Sie werden separat ausgewiesen.
- Die Auswahl ist auf aktuelle, zugängliche Feed-Artikel beschränkt. Zufallsauswahl beseitigt diese Einschränkung nicht.
- Öffentliche SynthID-Referenzschlüssel liefern keinen verlässlichen Nachweis produktiver Gemini-Wasserzeichen.
- Dieser Bericht verändert weder Analysegewichte noch Schwellen und berechnet keine behauptete menschlich/KI-Trefferquote.

Bei fehlenden oder unterschiedlichen Analysen zuerst `collect-news-tests.ps1 -Mode Evaluate` ausführen. Nach manueller Inhaltskontrolle kann dieser Bericht mit `-ReviewStatus Accepted` ausschließlich geprüfte Antworten betrachten.
