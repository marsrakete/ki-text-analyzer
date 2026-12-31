export const genreNotes = {
  general:
    "Vorlagen, Fachsprache und Listen können besonders gleichförmig wirken. Die Auswahl erklärt solche Einflüsse und ändert den Score nicht.",
  admin:
    "Feststehende Grußformeln, Pflichtangaben und Textbausteine erhöhen die Wiederholung. Vergleiche möglichst nur die frei formulierten Passagen.",
  press:
    "Einheitliche Einstiege, feste Zitatmuster und Unternehmensporträts können den Stil prägen. Prüfe den Nachrichtenteil getrennt vom Standardabbinder.",
  academic:
    "Wiederkehrende Fachbegriffe und feste Gliederungen sind üblich. Literaturverzeichnisse und Tabellen können die Satzstatistik verzerren.",
  fiction:
    "Kurze Dialoge, Figurenstimmen und absichtliche Wiederholungen verändern den Satzrhythmus. Vergleiche Erzählpassagen und Dialoge getrennt.",
  list: "Stichpunkte und wiederkehrende Handlungsanweisungen sind wenig mit Fließtext vergleichbar. Die Satzerkennung kann mehrere Punkte zu einem Satz zusammenfassen.",
};

/** Explain the next threshold without promising detection accuracy.
 * @param {object} result Metrics.
 * @param {object} basis Checklist.
 * @returns {string} Guidance. */
export function basisSummary(result, basis) {
  const count = result.ws.length;
  if (!count)
    return "Keine Wörter erkannt. Der angezeigte Zahlenwert ist sprachlich nicht interpretierbar.";
  if (count < 50)
    return "Unter 50 Wörtern bleibt der Index bei 50. Die Einzelmerkmale sind weiterhin sichtbar.";
  if (count < 80)
    return "Sehr kurze Textprobe. Einzelne Wendungen haben viel Gewicht. Der Score übernimmt nur 45 % der Abweichung vom Ausgangswert 50.";
  if (count < 150)
    return "Kurze Textprobe. Der Score übernimmt 70 % der Abweichung vom Ausgangswert 50.";
  if (count < 180)
    return "Ab 150 Wörtern entfällt die Längenkorrektur. Für eine mittlere Datengrundlage sind mindestens 180 Wörter und sechs erfüllte Kriterien nötig.";
  if (basis.groups < 6)
    return "Für eine mittlere Datengrundlage fehlen noch Kriterien. Die Liste zeigt, welche Vergleiche nur eingeschränkt möglich sind.";
  if (count < 500 || basis.groups < 8)
    return "Mittlere Datengrundlage. Für die höchste Stufe sind mindestens 500 Wörter und acht erfüllte Kriterien nötig.";
  return "Viele sprachliche Merkmale lassen sich auswerten. Auch bei langen Texten bleibt die Autorschaft offen.";
}

/** Present actual intermediate scores, including clipping.
 * @param {object} result Scoring output.
 * @returns {string} Score calculation. */
export function scorePath(result) {
  if (result.ws.length < 50) return "Zu wenig Text für Score V2 · neutraler Platzhalter 50/100";
  const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
  const steps = [
    "Start bei 50",
    "nach den sprachlichen Beiträgen " + number.format(result.rawScore),
  ];
  if (result.ws.length < 150)
    steps.push("nach Längenkorrektur " + number.format(result.adjustedScore));
  else steps.push("keine Längenkorrektur");
  const rounded = Math.round(result.adjustedScore);
  if (rounded !== result.adjustedScore) steps.push("gerundet " + rounded);
  if (rounded !== result.score) steps.push("auf den Bereich 5 bis 95 begrenzt");
  steps.push("Ergebnis " + result.score + "/100");
  return steps.join(" → ");
}
