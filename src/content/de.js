export const messages = {
  synthReferenceFinding: "{0} Signal",
  synthSettingsChanged:
    "SynthID-Einstellungen geändert. Für eine aktualisierte Gesamtinterpretation erneut „Analysieren“ starten.",
  synthBothComplete: "GPT‑2 und Gemma wurden automatisch geprüft.",
  synthPartial:
    "Nicht alle SynthID-Tests konnten ausgewertet werden. Details stehen in der Übersicht.",
  synthUnavailable: "Nicht auswertbar: {0}",
  synthAssessmentLabel: "Automatische SynthID-Referenzprüfung:",
  synthAssessment: "{0}: z = {1} – {2} Referenzsignal.",
  synthAssessmentLimit:
    "Diese Zusatzbefunde fließen in die Interpretation ein. Wegen der öffentlichen Beispielschlüssel und unkalibrierten Schwellen verändern sie den sprachlichen Score nicht. Ein unauffälliger oder nicht auswertbarer Test schließt KI-Autorenschaft nicht aus.",
  tokenizerNames: {
    gpt2: "GPT‑2",
    gemma: "Gemma",
  },
  synthConfiguration: "{0} Keys, ngram_len={1}",
  entropyTooltip: "{0} bit",
  analyzing: "analysiert …",
  analyze: "Analysieren",
  enterText: "Bitte zuerst einen Text eingeben.",
  analysisError: "Die Analyse konnte nicht abgeschlossen werden: {0}",
  tokenizerPreparing: "{0} wird vorbereitet …",
  tokenizerReady: "{0} bereit · {1} Token · {2} · {3}",
  bpe: "BPE, {0} Merges",
  sentencePiece: "SentencePiece",
  cacheSource: "aus Browser-Cache",
  localSource: "lokale Dateien geladen",
  memorySource: "bereits vorbereitet",
  readyNotice: "Tokenizer bereit. Die Tokenisierung läuft auf diesem Gerät.",
  tokenizerError: "Tokenizer konnte nicht geladen werden: {0}",
  cacheCleared: "Tokenizer-Cache gelöscht.",
  cacheNotice:
    "Beide Tokenizer werden beim nächsten Einsatz automatisch vorbereitet.",
  cacheError: "Tokenizer-Cache konnte nicht gelöscht werden: {0}",
  demoLoaded:
    "SynthID-Positivdemo geladen: direkte Token-IDs; kein Tokenizer erforderlich.",
  demoCleared:
    "Demo-Token entfernt. Für Textanalyse werden wieder beide Tokenizer verwendet.",
  checking: "prüft …",
  synthAnalyze: "SynthID-Referenzprüfung",
  synthError: "SynthID-Referenzprüfung: {0}",
  manualSource: "direkt eingegebene Token-IDs",
  gpt2Source: "GPT‑2-Tokenizer",
  gemmaSource: "Gemma-Tokenizer",
  withBos: " + BOS",
  withoutBos: " ohne BOS",
  invalidKeys: "Ungültige Watermark-Keys. Erwartet werden sichere Ganzzahlen.",
  invalidTokens:
    "Ungültige Token-ID-Liste. Erwartet werden nichtnegative sichere Ganzzahlen.",
  invalidNgram: "Die n-Gramm-Länge muss eine Ganzzahl zwischen 2 und 20 sein.",
  invalidHistory:
    "Die Context-History muss eine Ganzzahl zwischen 1 und 100000 sein.",
  tooFewTokens: "Mindestens {0} Token erforderlich.",
  allMasked: "Alle Kontexte wurden durch das Repetition-Masking verworfen.",
  cryptoMissing:
    "Für eigene Keys benötigt diese Browserumgebung WebCrypto/SHA-256.",
  unknownTokenizer: "Unbekannter Tokenizer.",
  invalidModel: "Die lokalen Tokenizer-Daten sind ungültig.",
  invalidText: "Erwartet wird ein Text.",
  assetError: "Tokenizer-Datei konnte nicht geladen werden: HTTP {0}",
  verdict:
    "Der Text zeigt {0}. Das Ergebnis ist heuristisch und darf nicht als Beweis für KI-Autorenschaft verwendet werden.",
  words: "{0} Wörter",
  signals: "{0} von 9",
  meaningLabel: "Was bedeutet das Ergebnis?",
  analysisMeaning:
    "Der KI-Indikator beschreibt die Auffälligkeit statistischer und stilistischer Muster im Text. Er gibt keine Wahrscheinlichkeit für KI-Autorenschaft an. Auch menschliche Texte können hohe Werte erreichen; KI-Texte können unauffällig bleiben.",
  confidenceMeaning:
    "Die Aussagekraft beschreibt, wie viel Text und wie viele Merkmalsgruppen auswertbar sind. Auch „hoch“ bedeutet keine hohe Sicherheit über die Herkunft. Die Gruppen sind keine unabhängigen Beweise und die Einstufung ist keine gemessene Trefferquote.",
  shortTextMeaning:
    "Bei diesem kurzen Text stehen nur wenige sprachliche Muster zum Vergleich zur Verfügung. Einzelne Formulierungen können das Ergebnis stark beeinflussen; der Score wird deshalb in Richtung des neutralen Werts 50 abgeschwächt.",
  synthMeaning:
    "Diese Prüfung sucht ein Wasserzeichensignal mit den gewählten Einstellungen. Tokenizer und Wasserzeichen-Konfiguration müssen zur Erzeugung des Textes passen. Sie erkennt nicht allgemein alle KI- oder Gemini-Texte.",
  synthSignalMeaning:
    "Das erhöhte Signal passt zur geprüften Referenzkonfiguration. Daraus lässt sich weder der konkrete Erzeuger noch eine verlässliche Wahrscheinlichkeit für KI-Autorenschaft bestimmen.",
  synthNoSignalMeaning:
    "Ein unauffälliges Signal schließt KI-Autorenschaft oder ein anderes Wasserzeichen nicht aus. Andere Einstellungen, kurze Texte und nachträgliche Bearbeitungen können die Erkennung beeinträchtigen.",
  synthCalibrationMeaning:
    "Der z-Wert dient hier nur zur Orientierung. Er ist eine Näherung mit nicht kalibrierten Schwellen; die angezeigte Signalstärke ist keine bestätigte Trefferentscheidung.",
  scoreExplanation:
    "Der Score beschreibt die Auffälligkeit sprachlicher Muster und dient als heuristischer KI-Indikator. Er ist kein Wahrscheinlichkeitswert. Ein Ergebnis von {0}/100 bedeutet also nicht, dass der Text mit {0} % Wahrscheinlichkeit von einer KI stammt.",
  scoreOrigin:
    "Die Berechnung beginnt bei 50 Punkten als neutralem Ausgangswert. Auffällige Merkmale erhöhen oder senken diesen Wert. Bei kurzen Texten werden die Ausschläge anschließend wieder in Richtung 50 abgeschwächt.",
  interpretationLabel: "Interpretation dieses Textes:",
  interpretationHuman:
    "Der Text zeigt derzeit mehr Merkmale, die gegen einen stark geglätteten KI-Stil sprechen.",
  interpretationMixed:
    "Die Merkmale sind gemischt. Aus diesem Text allein lässt sich keine belastbare Tendenz ableiten.",
  interpretationAi:
    "Mehrere statistische und stilistische Merkmale passen zu typischen KI-Textmustern, sind aber auch bei menschlichen Texten möglich.",
  interpretationStrong:
    "Mehrere starke Heuristiken zeigen in dieselbe Richtung. Auch dieser Wert bleibt jedoch ein Indikator und kein Herkunftsnachweis.",
  scoreUp: "KI-Indikator steigt",
  scoreDown: "KI-Indikator sinkt",
  scoreNeutral: "Ausgangspunkt",
  invisibleCount: "{0} unsichtbare/auffällige Unicode-Zeichen",
  invisibleWarning:
    "Das ist ein technischer Befund, aber kein Beweis für ein KI-Wasserzeichen. Solche Zeichen können auch aus Copy/Paste, Office, Websites oder typografischer Bearbeitung stammen.",
  noInvisible: "Keine typischen unsichtbaren Unicode-Marker gefunden",
  noInvisibleDetail:
    "Es wurden keine Zero-Width-Zeichen, Soft Hyphens oder ähnliche unsichtbare Marker erkannt.",
  mixedScripts:
    "Zusätzlich wurden Zeichen aus gemischten Schriftsystemen erkannt: Latein {0}, Kyrillisch {1}, Griechisch {2}. Das kann auf Homoglyphen hindeuten, muss aber nicht verdächtig sein.",
  repeatLabel: "Häufig wiederholte Inhaltswörter:",
  noRepeats: "Keine auffälligen Wortwiederholungen.",
  punctuationLabel: "Interpunktion:",
  punctuationDetail:
    "{0} strukturierende Satzzeichen, {1} Fragezeichen, {2} Ausrufezeichen, {3} Anführungszeichen.",
  structureLabel: "Strukturmarker:",
  noStructure: "keine typischen Marker erkannt",
  noSentences: "Zu wenige Sätze für eine lokale Analyse.",
  noData: "Keine ausreichenden Daten.",
  windowSentences: "Sätze {0}–{1}",
  uniform: "sehr gleichmäßig",
  medium: "mittel",
  variable: "variabel",
  entropyTrend: "Lokale Wortentropie: {0} bis {1} bit; Streuung {2}.",
  noEntropyTrend: "Zu wenig Text für einen belastbaren Entropieverlauf.",
  noReasons:
    "Keine starken Einzelindikatoren. Der Score liegt nahe am neutralen Ausgangswert.",
  findingRegularity: "auffällig hohe strukturelle Regelmäßigkeit",
  findingRedundancy: "erhöhte Redundanz und wiederkehrende n-Gramm-Muster",
  findingDiversity:
    "vergleichsweise geringe oder sehr gleichmäßig verteilte sprachliche Vielfalt",
  findingStyle: "mehrere typische KI-Stilmarker",
  findingUnicode: "{0} unsichtbare Unicode-Marker",
  findingNone: "keine einzelne Signalgruppe ist stark auffällig",
  finding:
    "Die stärkste Signalgruppe ist {0} mit {1}/100. Auffällig sind {2}. Die Aussagekraft der Analyse ist {3}. {4}Der Gesamtscore sollte als heuristische Musterbewertung und nicht als Herkunftsnachweis gelesen werden.",
  findingUnicodeNote:
    "Die Unicode-Marker sind ein technischer Befund, aber kein Beweis für KI-Autorenschaft. ",
  regularity: "Regelmäßigkeit",
  redundancy: "Redundanz",
  diversity: "sprachliche Vielfalt",
  style: "KI-Stilmuster",
  synthNone: "kein auffälliges",
  synthLight: "leicht erhöhtes",
  synthIncreased: "erhöhtes",
  synthStrong: "starkes",
  synthFinding:
    "Mit {0} ergibt sich ein Weighted-Mean-Score von {1} und ein orientierender Nullmodell-z-Wert von {2}. Das ist ein {3} Referenzsignal. Die z-Einordnung ist eine lokale Orientierung, keine von Google veröffentlichte universelle Entscheidungsschwelle.",
  synthRows: [
    [
      "Konfiguration",
      "Muss zur beim Generieren verwendeten Watermark-Konfiguration passen.",
    ],
    [
      "Hash-IV",
      "Aus SHA-256 der int64-Keyfolge; bei Default-Keys fest reproduziert.",
    ],
    ["Mean", "Ungewichteter Mittelwert der gültigen binären g-values."],
    [
      "Weighted Mean",
      "Layer-Gewichte linear 10 → 1, anschließend normalisiert.",
    ],
    [
      "Abweichung von 0,5",
      "Unter einem idealisierten unmarkierten Nullmodell liegt der Erwartungswert ungefähr bei 0,5.",
    ],
    [
      "Orientierender z-Wert",
      "Nur Näherung; ignoriert Abhängigkeiten und ersetzt keine kalibrierte Schwelle.",
    ],
    [
      "Maskierte Wiederholungskontexte",
      "Wiederholte (n−1)-Token-Kontexte liefern kein zusätzliches Watermark-Evidenzsignal.",
    ],
  ],
};

/** Substitute indexed values into a central content string.
 * @param {string} pattern Content with indexed placeholders such as {0}.
 * @param {...*} values Plain values, never interpreted as markup.
 * @returns {string} Formatted text. */
export function format(pattern, ...values) {
  return pattern.replace(
    /\{(\d+)\}/g,
    /** Adapt the supplied value for this module’s enclosing operation.
     * @param {*} match Value supplied by the enclosing operation.
     * @param {*} index Value supplied by the enclosing operation.
     * @returns {*} Result of this operation. */
    (match, index) => {
      if (Number(index) < values.length) {
        return String(values[Number(index)]);
      }
      return match;
    },
  );
}
