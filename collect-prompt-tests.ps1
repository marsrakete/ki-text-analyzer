<#
.SYNOPSIS
Erzeugt und erfasst zehn freie Schreibaufgaben bei Gemini und ChatGPT.
.DESCRIPTION
Nutzt dieselbe sichtbare Edge-/Playwright-Automatik wie die RSS-Sammlung, ohne RSS oder Vorlagentexte.
Standardmäßig automatisch: zehn Aufgaben mal zwei Anbieter, insgesamt bis zu zwanzig Antworten.
Aufgaben bleiben pro Run eingefroren. Daten liegen privat unter .tools/prompt-tests/runs/<RunName>.
Bei Anmeldung, CAPTCHA, Limits oder unklarer Antwort hält die Automatik an.
Gesendete Versuche werden beim Fortsetzen nicht automatisch erneut gesendet.
Antworten bleiben ungeprüft; mögliche Ablehnungen und Längenabweichungen werden gesondert markiert.
.PARAMETER Mode
All: vorbereiten, Chats, lokale Analyse, Bericht. Prepare: nur Aufgaben anlegen, ohne Netzwerk.
Chats: Sammlung fortsetzen. Review: Antworten lokal kontrollieren.
Evaluate: lokale Webseite einschließlich beider SynthID-Referenztests, danach Bericht.
Report: nur vorhandene Messwerte zusammenfassen. Import: manuell gerettete Antwort hinzufügen.
.PARAMETER RunName
Neue oder bestehende Sammlung. Standard: lokaler Zeitstempel.
.PARAMETER Manual
Bestätigungen vor Versand und Übernahme im Browser verlangen. Standard ist automatischer Ablauf.
.PARAMETER Automatic
Explizite Auswahl der ohnehin standardmäßigen Automatik. Nicht mit Manual kombinierbar.
.PARAMETER PromptId
Aufgaben-ID aus run.json; erforderlich bei Import.
.PARAMETER Provider
gemini oder chatgpt; erforderlich bei Import. Sonst werden beide Anbieter verwendet.
.PARAMETER ResponseFile
UTF-8-Datei mit der geretteten vollständigen Antwort; erforderlich bei Import.
.PARAMETER ModelLabel
Tatsächlich beobachtete Modellbezeichnung beim manuellen Import, keine vermutete Versionsnummer.
.OUTPUTS
run.json, tasks/<ID>.json, Screenshots und reports/auswertung.md sowie .json im privaten Run.
Keine menschlichen Vergleichstexte und keine behauptete Erkennungsquote.
.EXAMPLE
.\collect-prompt-tests.ps1 -RunName frei-01
.EXAMPLE
.\collect-prompt-tests.ps1 -Mode Prepare -RunName frei-01
.EXAMPLE
.\collect-prompt-tests.ps1 -Mode Chats -RunName frei-01
.EXAMPLE
.\collect-prompt-tests.ps1 -Mode Review -RunName frei-01
.EXAMPLE
.\collect-prompt-tests.ps1 -Mode Evaluate -RunName frei-01
#>
[CmdletBinding()]
param(
    [ValidateSet('All', 'Prepare', 'Chats', 'Review', 'Evaluate', 'Report', 'Import')]
    [string]$Mode = 'All',
    [ValidatePattern('^[a-zA-Z0-9_-]{1,80}$')]
    [string]$RunName = (Get-Date -Format 'yyyyMMdd-HHmmss'),
    [switch]$Manual,
    [switch]$Automatic,
    [string]$PromptId,
    [ValidateSet('gemini', 'chatgpt')]
    [string]$Provider,
    [string]$ResponseFile,
    [string]$ModelLabel
)
$ErrorActionPreference = 'Stop'
if ($Manual -and $Automatic) { throw 'Manual und Automatic können nicht gemeinsam verwendet werden.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js fehlt.' }
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules/@playwright/test'))) {
    throw 'Projektabhängigkeiten fehlen. Zuerst npm ci ausführen.'
}
$runnerArgs = @((Join-Path $PSScriptRoot 'scripts/prompt-tests/run.js'), '--mode', $Mode.ToLowerInvariant(), '--run', $RunName)
if ($Manual) { $runnerArgs += '--manual' }
if ($Mode -eq 'Import') {
    if (-not $PromptId -or -not $Provider -or -not $ResponseFile) {
        throw 'Import benötigt PromptId, Provider und ResponseFile.'
    }
    $runnerArgs += @('--task', $PromptId, '--provider', $Provider, '--response', (Resolve-Path -LiteralPath $ResponseFile).Path)
    if ($ModelLabel) { $runnerArgs += @('--model', $ModelLabel) }
}
& node @runnerArgs
if ($LASTEXITCODE -ne 0) { throw "Promptsammlung fehlgeschlagen (Exitcode $LASTEXITCODE). Vorhandene Daten bleiben erhalten." }
