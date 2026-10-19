<#
.SYNOPSIS
Erstellt eine verständliche statistische Auswertung einer lokalen Nachrichtentestsammlung.
.DESCRIPTION
Liest run.json und die aktuellen Artikeldateien unter .tools/news-tests/runs/<RunName>.
Zeigt Vollständigkeit und gepaarte Punktwerte je Anbieter, Prüfstatus und Rechenstand.
Speichert einen Markdown-Bericht und einen textfreien JSON-Bericht im Unterordner reports.
Originaltexte, Antworten, Prüfstatus und gespeicherte Analysen bleiben unverändert.
Das Skript benötigt Node.js, ruft keine Webseite auf und startet keinen Browser.
Es berechnet keine behauptete Erkennungsquote und ändert keine Analysegewichte.
Bei Mehrfachantworten zählt die zuletzt gespeicherte übernommene Antwort je Artikel/Anbieter.
.PARAMETER RunName
Name der bestehenden Sammlung, beispielsweise auto-03. Pflichtparameter.
.PARAMETER ReviewStatus
All (Standard): geprüfte und ungeprüfte Antworten getrennt anzeigen.
Accepted: nur geprüfte Antworten. Unreviewed: nur ungeprüfte Antworten.
Der Filter wird nach Auswahl der letzten übernommenen Antwort angewendet.
.PARAMETER Top
Anzahl der Beispiele mit größten und kleinsten Punktdifferenzen. Standard 5, erlaubt 1–50.
.OUTPUTS
Konsolenübersicht sowie reports/auswertung-<Status>.md und .json im privaten Run-Verzeichnis.
Berichte desselben Filters werden bei erneuter Ausführung aktualisiert.
Fehlende einzelne Artikel/Analysen werden als Datenhinweise ausgewiesen.
Ein fehlendes oder ungültiges Manifest führt zum Abbruch mit einem Fehler.
.EXAMPLE
.\report-news-tests.ps1 -RunName auto-03
.EXAMPLE
.\report-news-tests.ps1 -RunName auto-03 -ReviewStatus Accepted -Top 10
.EXAMPLE
Get-Help .\report-news-tests.ps1 -Full
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-zA-Z0-9_-]{1,80}$')]
    [string]$RunName,
    [ValidateSet('All', 'Accepted', 'Unreviewed')]
    [string]$ReviewStatus = 'All',
    [ValidateRange(1, 50)]
    [int]$Top = 5
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js fehlt.' }
$runnerPath = Join-Path $PSScriptRoot 'scripts/news-tests/report-cli.js'
& node $runnerPath --run $RunName --review $ReviewStatus.ToLowerInvariant() --top ([string]$Top)
if ($LASTEXITCODE -ne 0) { throw "Bericht konnte nicht erstellt werden (Exitcode $LASTEXITCODE)." }
