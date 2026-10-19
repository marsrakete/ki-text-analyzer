# Nachrichten und aktuelle Chat-Umschreibungen testen

Gemeinsamer Einstieg mit Skriptpfaden, Konfiguration, Startbefehlen, Ergebnisablage und dem Weg zu geprüften Analyseverbesserungen: [TESTSAMMLUNGEN.md](TESTSAMMLUNGEN.md).

`collect-news-tests.ps1` sammelt zufällige RSS-Artikel von SPIEGEL, FOCUS, Kölner Stadt-Anzeiger und ARD/Tagesschau, lässt sie in Gemini und ChatGPT umschreiben und prüft die Texte mit unserer lokalen Anwendung. API-Schlüssel sind nicht erforderlich.

## Kleiner erster Durchlauf

Voraussetzungen: Node.js, die Projektabhängigkeiten (`npm ci`), Microsoft Edge und PowerShell 5.1 oder neuer. Es werden keine Pakete oder Browser automatisch installiert. Die Browserarbeit übernehmen die vorhandenen Node-/Playwright-Abhängigkeiten.

```powershell
.\collect-news-tests.ps1 -Mode Collect -RunName pilot
.\collect-news-tests.ps1 -Mode Chats -RunName pilot
.\collect-news-tests.ps1 -Mode Evaluate -RunName pilot
```

Oder alles nacheinander:

```powershell
.\collect-news-tests.ps1 -RunName pilot -CountPerSource 1
```

Standard: ein geeigneter Artikel pro Seite. Die Auswahl ist zufällig innerhalb aktueller Feed-Einträge, nicht innerhalb aller Veröffentlichungen. Artikel dürfen höchstens sieben Tage alt sein und müssen zwischen 150 und 2500 Wörtern enthalten. Pro Seite werden höchstens 20 Kandidaten abgerufen. Zugangsschranken, ungeeignete Texte und Fehler werden protokolliert; deshalb können weniger Artikel entstehen als angefordert.

## Automatikmodus

Mit `-Automatic` laufen Senden, Warten, Speichern, Artikelwechsel und anschließende Analyse ohne Return-Tasten durch:

```powershell
.\collect-news-tests.ps1 -Automatic -RunName auto-01 -CountPerSource 1
```

Für eine bereits gesammelte, noch nicht bearbeitete Auswahl geht auch `-Mode Chats -Automatic`. Bereits gesendete Versuche und vorhandene Antworten bleiben geschützt und werden nicht erneut gesendet.

Der Modus lehnt die bekannten nicht erforderlichen ChatGPT-Cookies automatisch ab. Anmeldungen, Captchas, andere Dialoge und unklare Antworten erfordern weiterhin Eingreifen. Vor dem Senden kann eine behobene Hürde mit Enter erneut geprüft werden. Fehler nach dem Senden halten den gesamten Durchlauf an; eine vorhandene Antwort kann vor dem Schließen manuell kopiert werden.

Die Übernahme erfordert fünf Sekunden unveränderten Text, keinen sichtbaren Stop-Button und ein Fertig-Signal: bei ChatGPT einen Abschlussmarker, bei Gemini die Kopierfunktion der Antwort. Das ist eine technische Abschlussprüfung, keine Prüfung der inhaltlichen Qualität.

Automatische Antworten tragen `status: unreviewed`, `reviewRequired: true` und `completionVerifiedByOperator: false`. Sie werden analysiert; `summary.json` kennzeichnet jeden Vergleich mit `reviewStatus`. Geprüfte und ungeprüfte Antworten dürfen nicht als gleichwertig bestätigte Ergebnisse zusammengefasst werden.

Die spätere Sammelkontrolle erfolgt lokal ohne erneute Chat-Aufrufe:

```powershell
.\collect-news-tests.ps1 -Mode Review -RunName auto-01
.\collect-news-tests.ps1 -Mode Evaluate -RunName auto-01
```

Hier zeigt das Terminal die gespeicherten Antworten. Enter bestätigt, s verwirft, q beendet die Kontrolle. Der zweite Befehl aktualisiert die Zusammenfassung mit den Review-Statuswerten.

## Sichtbare Chats mit Kontrolle

Das Skript öffnet Edge in einem eigenen Browserkontext ohne dauerhaft gespeichertes Profil. Dein normales Browserprofil wird nicht verwendet. Cookie-Auswahl, Anmeldung, Nutzungsbedingungen und Captchas bedienst du selbst. Im Terminal bestätigst du, dass der Chat bereit ist; erst dann fügt das Skript den Auftrag ein und sendet ihn. Nach dem Auslesen prüfst du die fertige Antwort im Browser, bevor sie übernommen wird. `s` überspringt, `q` beendet den Chat-Durchlauf und verhindert die anschließende automatische Auswertung.

Für jeden Artikel und Anbieter beginnt eine neue Unterhaltung. Beide Anbieter erhalten denselben Auftrag und denselben vollständigen Text. Dabei wird der Artikel an den Chat-Anbieter übertragen. Die lokale Analyse sperrt dagegen externe Netzwerkzugriffe.

Antwortablehnungen, Limits oder unfertige Antworten dürfen nicht übernommen werden. Die Selektoren stehen in `config/news-tests.config.json`. Bei einer geänderten Oberfläche wird ein Fehler gespeichert. Bereits als gesendet protokollierte Versuche werden beim Fortsetzen **nicht automatisch erneut gesendet**. Wenn die Antwort nicht ausgelesen werden konnte, gibt es einen manuellen Import.

Die anonymen Eingabefelder beider Chats wurden geprüft. Die Antwortstruktur des aktuellen ChatGPT-Layouts wurde mit einer unabhängigen echten Testantwort überprüft; das bisherige Layout bleibt ebenfalls unterstützt. Ein echter Automatikpilot mit vier Artikeln und acht Antworten wurde einschließlich lokaler Analyse ohne manuelle Return-Eingaben erfolgreich durchlaufen. Das belegt diesen Durchlauf, nicht die dauerhafte Stabilität der wechselnden Weboberflächen; die Antwortinhalte bleiben bis zur Kontrolle ungeprüft.

## Ablage und Fortsetzung

Alles liegt unter `.tools/news-tests/runs/<RunName>/`, ist durch `.gitignore` ausgeschlossen und wird vom Webseitenserver nicht ausgeliefert.

- `run.json`: Auswahl, eingefrorene Konfiguration, übersprungene Kandidaten und Fehler.
- `articles/<ID>.json`: Quellenadresse, Titel, Veröffentlichungs- und Abrufdatum, Original, Prompt, Antwortversuche, Modellangaben und Analysen.
- Anbieter-Screenshots: Beleg übernommener Antworten im sichtbaren Chat.
- `summary.json`: Paarweiser Vergleich der Punktwerte und Textlängen ohne Artikeltexte.

Mit demselben `RunName` setzt du eine Sammlung fort. Die Auswahl und der Umschreibungsauftrag bleiben eingefroren; Browserselektoren und Bedienhinweise werden aus der aktuellen Konfiguration geladen, damit Oberflächenkorrekturen auch für vorhandene Sammlungen gelten. `Collect` ergänzt bis zur Zielzahl je Seite; vorhandene Artikel werden nicht ersetzt. `Chats` überspringt übernommene und bereits gesendete Versuche. `Evaluate` berechnet vorhandene Texte mit dem aktuellen Stand unserer Anwendung erneut.

Die Auswertung verwendet die tatsächliche lokale Webseite einschließlich beider automatischer SynthID-Referenzprüfungen. Sie verändert keine Regeln oder Schwellen. Vier Artikel sind ein Funktionstest und keine gemessene Erkennungsquote.

## Ergebnisbericht erstellen

Nach `Evaluate` erzeugt ein eigener, vollständig lokaler Befehl eine lesbare Auswertung:

```powershell
.\report-news-tests.ps1 -RunName auto-03
```

Er liest die aktuellen Artikeldateien und ihre vorhandenen Messwerte. Er startet keine Chats oder Browser, rechnet die Textanalyse nicht neu und ändert weder Antworten noch Prüfstatus. Dadurch berücksichtigt er auch eine inzwischen abgeschlossene Inhaltskontrolle, wenn `summary.json` noch einen älteren Prüfstatus enthält.

Die Konsole zeigt Vollständigkeit und Mittelwerte je Anbieter. Im privaten Run-Unterordner `reports` entstehen `auswertung-all.md` und `auswertung-all.json`. Der Markdown-Bericht ergänzt Mediane, Punktbereiche und deren Schnitt, Textlängen, Längen-Differenz-Korrelation, Modellangaben sowie Beispiele mit größten und kleinsten Punktdifferenzen. Der JSON-Bericht enthält dieselben Messdaten maschinenlesbar, ohne Original- oder Antworttexte.

Optionen:

| Parameter                  | Bedeutung                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `-RunName`                 | Bestehende Sammlung; Pflichtparameter.                                             |
| `-ReviewStatus All`        | Standard: geprüfte und ungeprüfte Antworten getrennt.                              |
| `-ReviewStatus Accepted`   | Nur geprüfte Antworten.                                                            |
| `-ReviewStatus Unreviewed` | Nur ungeprüfte Antworten.                                                          |
| `-Top 10`                  | Je zehn Beispiele mit größten und kleinsten Differenzen; Standard 5, erlaubt 1–50. |

```powershell
.\report-news-tests.ps1 -RunName auto-03 -ReviewStatus Accepted -Top 10
Get-Help .\report-news-tests.ps1 -Full
```

Berichte unterschiedlicher Statusfilter erhalten unterschiedliche Dateinamen; ein erneuter Lauf aktualisiert nur die Berichte des gewählten Filters. Eine leere Auswahl wird ausdrücklich als solche ausgewiesen und nicht als nullprozentige Erkennung dargestellt.

Pro Artikel und Anbieter zählt nur die zuletzt gespeicherte übernommene Antwort. Danach greift der Statusfilter. Mehrfachantworten werden gemeldet, ohne Artikel mehrfach zu gewichten. Fehlende Artikel, ungültige Versuche und fehlende Analysen erscheinen als Datenhinweise. Verschiedene Rechenstände innerhalb eines Paares werden ausgeschlossen; unterschiedliche Stände zwischen Paaren bilden getrennte Gruppen. Fehlende Fingerabdrücke bleiben als unbekannter Rechenstand erkennbar.

„KI höher %“ ist der Anteil positiver Differenzen in den jeweiligen Artikelpaaren, keine Erkennungsquote. Der gemeinsame Min–Max-Bereich ist keine vollständige Messung der Verteilungsüberlappung. Die Wortlängen-Korrelation beweist keine Ursache. Der Bericht ändert keine Gewichte oder Schwellen. Die Berechnungslogik liegt in `scripts/news-tests/report.js`; Beschriftungen und Berichtsvorlage sind separat in `config/news-report.config.json` und `templates/news-report.md` abgelegt.

## Manuelle Antwort übernehmen

Kopiere ausschließlich die fertige Chat-Antwort in eine UTF-8-Datei. Artikel-ID und Prompt findest du in den JSON-Dateien.

```powershell
.\collect-news-tests.ps1 -Mode Import -RunName pilot `
  -ArticleId 'SHA256-ID-AUS-RUN.JSON' -Provider gemini `
  -ResponseFile '.\antwort.txt' -ModelLabel 'Sichtbare Bezeichnung'
.\collect-news-tests.ps1 -Mode Evaluate -RunName pilot
```

Der Import dokumentiert die manuelle Übernahme. Das Erzeugungsdatum bleibt unbekannt; das Importdatum wird gespeichert.

## Aussagekraft

Wir vergleichen veröffentlichte Originale mit KI-Umschreibungen derselben Artikel. Die Originale tragen das Merkmal `publisher_original_unverified`: Sie sind **keine nachweislich menschliche Kontrollgruppe**. Umschreibungen entsprechen nicht vollständig frei erzeugten KI-Texten.

Kostenlose Webchats garantieren keine Modellversion. Gespeichert werden sichtbare Bezeichnungen vor und nach dem Vorgang sowie Zeitpunkte. `exactVersion` bleibt unbekannt und `versionVerified` bleibt `false`. Auch „Flash-Lite“ belegt keine Versionsnummer. Der Test beschreibt den zum Zeitpunkt zugänglichen Chat.

SynthID verwendet öffentliche Referenzschlüssel. Seine Befunde belegen keine produktiven Gemini-Wasserzeichen und werden nicht als zusätzliche Punkte verrechnet.

## Ergänzung: frei erzeugte Texte

Die separate Sammlung mit zehn Schreibaufgaben für ChatGPT und Gemini ist in [PROMPTTESTS.md](PROMPTTESTS.md) dokumentiert. Sie verwendet dieselbe Chat-Automatik, benötigt aber keine RSS-Artikel und speichert ihre Daten getrennt.

## Quellen

- SPIEGEL: <https://www.spiegel.de/index.rss>
- FOCUS Politik: <https://www.focus.de/politik/rss>
- KStA Politik: <https://feed.ksta.de/feed/rss/politik/index.rss> – [offizielle Übersicht](https://www.ksta.de/redaktion/service-rss-feeds-auf-ksta-de-228969).
- ARD/Tagesschau: <https://www.tagesschau.de/index~rss2.xml> – [offizielle Übersicht](https://www.tagesschau.de/infoservices/rssfeeds).

Die Sammlung dient dem lokalen Test und wird nicht veröffentlicht. Tagesschau beschränkt die Feed-Nutzung auf privaten, nicht-kommerziellen Gebrauch und untersagt die Veröffentlichung nicht ausdrücklich freigegebener Inhalte. Vor anderer Nutzung sind die Bedingungen der jeweiligen Quelle zu prüfen. Erkannte Premiumtexte werden übersprungen; Zugangsschranken werden nicht umgangen.
