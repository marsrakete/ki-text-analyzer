<#
.SYNOPSIS
Sammelt zufällige aktuelle RSS-Artikel, führt sichtbare Chat-Umschreibungen durch und analysiert sie lokal.
.DESCRIPTION
PowerShell-Einstieg für die modularen Node-/Playwright-Helfer. Keine API-Schlüssel erforderlich.
Artikel und Antworten bleiben in .tools/news-tests/runs und werden nicht eingecheckt.
Cookie-Auswahl, Anmeldung, Captchas und Antwortkontrolle erfolgen durch den Bediener.
.PARAMETER Mode
All: gesamter Ablauf; Collect: Artikel; Chats: Umschreibungen; Evaluate: lokale Analyse; Import: manuelle Antwort; Review: gespeicherte Automatikantworten prüfen.
.PARAMETER RunName
Durchlaufname für neue Sammlung oder Fortsetzung. Standard: lokaler Zeitstempel.
.PARAMETER CountPerSource
Zielzahl pro Nachrichtenseite, 1 bis 20. Standard: ein Artikel je Seite.
.PARAMETER ArticleId
Artikel-ID aus run.json für einen manuellen Import.
.PARAMETER Provider
Gemini oder ChatGPT für einen manuellen Import.
.PARAMETER ResponseFile
UTF-8-Datei mit einer manuell kopierten Antwort.
.PARAMETER ModelLabel
Tatsächlich sichtbare Modellbezeichnung; keine vermutete Versionsnummer.
.PARAMETER Automatic
Sendet bei bereitstehendem Chat automatisch und speichert fertige Antworten als ungeprüft. Hält bei Problemen an.
.OUTPUTS
Lokale JSON-Dateien, Browserbelege und Konsolenstatus. Exitcode ungleich null bei Fehlern.
.EXAMPLE
.\collect-news-tests.ps1 -Mode Collect -RunName pilot
.EXAMPLE
.\collect-news-tests.ps1 -Mode Chats -RunName pilot
.EXAMPLE
.\collect-news-tests.ps1 -Mode Evaluate -RunName pilot
#>
[CmdletBinding()]
param(
    [ValidateSet('All', 'Collect', 'Chats', 'Evaluate', 'Import', 'Review')]
    [string]$Mode = 'All',
    [ValidatePattern('^[a-zA-Z0-9_-]{1,80}$')]
    [string]$RunName = (Get-Date -Format 'yyyyMMdd-HHmmss'),
    [ValidateRange(1, 20)]
    [int]$CountPerSource = 1,
    [string]$ArticleId,
    [ValidateSet('gemini', 'chatgpt')]
    [string]$Provider,
    [string]$ResponseFile,
    [string]$ModelLabel,
    [switch]$Automatic
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js fehlt. Bitte die Projektvoraussetzungen aus TECHNISCH.md installieren.'
}
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules/@playwright/test'))) {
    throw 'Projektabhängigkeiten fehlen. Im Projektordner zuerst npm ci ausführen.'
}
$runnerArgs = @('scripts/news-tests/run.js', '--mode', $Mode.ToLowerInvariant(), '--run', $RunName, '--count', [string]$CountPerSource)
if ($Automatic) { $runnerArgs += '--automatic' }
if ($Mode -eq 'Import') {
    if (-not $ArticleId -or -not $Provider -or -not $ResponseFile) {
        throw 'Import benötigt ArticleId, Provider und ResponseFile.'
    }
    $runnerArgs += @('--article', $ArticleId, '--provider', $Provider, '--response', (Resolve-Path -LiteralPath $ResponseFile).Path)
    if ($ModelLabel) { $runnerArgs += @('--model', $ModelLabel) }
}
Push-Location -LiteralPath $PSScriptRoot
try {
    & node @runnerArgs
    if ($LASTEXITCODE -ne 0) { throw "Testsammlung fehlgeschlagen (Exitcode $LASTEXITCODE). Vorhandene JSON-Dateien bleiben erhalten." }
} finally {
    Pop-Location
}
