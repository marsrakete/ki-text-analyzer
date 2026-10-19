import { mean, median } from "../../src/shared/statistics.js";

/** Summarize a finite numeric series without manufacturing values for missing data.
 * @param {number[]} values Nonempty finite measurements, or an empty list.
 * @returns {object|null} Count, mean, median and inclusive range; null for no observations. */
function describe(values) {
  if (!values.length) {
    return null;
  }
  return {
    count: values.length,
    mean: mean(values),
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/** Check whether stored scores and lengths can support a paired comparison.
 * @param {object} analysis Stored application analysis.
 * @returns {boolean} True for finite scores in [0,100] and a positive word count. */
function usableAnalysis(analysis) {
  return Boolean(
    analysis &&
    Number.isFinite(analysis.score) &&
    analysis.score >= 0 &&
    analysis.score <= 100 &&
    Number.isFinite(analysis.wordCount) &&
    analysis.wordCount > 0,
  );
}

/** Measure association of score changes with relative length changes, without causal claims.
 * @param {object[]} pairs Valid score pairs containing a positive word ratio.
 * @returns {number|null} Pearson correlation, or null for insufficient or constant observations. */
function lengthCorrelation(pairs) {
  if (pairs.length < 3) {
    return null;
  }
  const changes = [];
  const lengths = [];
  for (const pair of pairs) {
    changes.push(pair.difference);
    lengths.push(pair.wordRatio);
  }
  const xMean = mean(lengths),
    yMean = mean(changes);
  let covariance = 0,
    xVariance = 0,
    yVariance = 0;
  for (let index = 0; index < pairs.length; index++) {
    const x = lengths[index] - xMean,
      y = changes[index] - yMean;
    covariance += x * y;
    xVariance += x * x;
    yVariance += y * y;
  }
  if (!xVariance || !yVariance) {
    return null;
  }
  return covariance / Math.sqrt(xVariance * yVariance);
}

/** Aggregate one provider/review/code-version group with matched original observations.
 * @param {object[]} pairs Nonempty matched comparisons in the same group.
 * @returns {object} Descriptive differences, overlap, length diagnostics and model labels. */
function summarizeGroup(pairs) {
  const originals = [],
    rewrites = [],
    differences = [],
    wordRatios = [],
    originalWords = [],
    rewriteWords = [];
  const models = new Set();
  let higher = 0,
    equal = 0,
    lower = 0;
  for (const pair of pairs) {
    originals.push(pair.originalScore);
    rewrites.push(pair.rewriteScore);
    differences.push(pair.difference);
    originalWords.push(pair.originalWords);
    rewriteWords.push(pair.rewriteWords);
    wordRatios.push(pair.wordRatio);
    models.add(pair.modelLabel);
    if (pair.difference > 0) {
      higher++;
    } else if (pair.difference < 0) {
      lower++;
    } else {
      equal++;
    }
  }
  const original = describe(originals),
    rewrite = describe(rewrites);
  const start = Math.max(original.min, rewrite.min),
    end = Math.min(original.max, rewrite.max);
  let overlap = null;
  if (start <= end) {
    overlap = { min: start, max: end };
  }
  return {
    provider: pairs[0].provider,
    reviewStatus: pairs[0].reviewStatus,
    sourceFingerprint: pairs[0].sourceFingerprint,
    count: pairs.length,
    original,
    rewrite,
    difference: describe(differences),
    higher,
    equal,
    lower,
    higherPercent: (100 * higher) / pairs.length,
    overlap,
    modelLabels: [...models].sort(),
    originalWords: describe(originalWords),
    rewriteWords: describe(rewriteWords),
    wordRatio: describe(wordRatios),
    lengthDifferenceCorrelation: lengthCorrelation(pairs),
  };
}

/** Build a text-free descriptive report from authoritative article records, without changing inputs.
 * @param {object} run Manifest containing unique article IDs and configured providers.
 * @param {object[]} records Article records, including loadError placeholders for unreadable files.
 * @param {object} options Review filter (all/accepted/unreviewed), top count and injectable report time.
 * @returns {object} Coverage, valid paired comparisons, grouped statistics, issues and selected examples. */
export function buildNewsReport(
  run,
  records,
  { reviewStatus = "all", top = 5, now = new Date().toISOString() } = {},
) {
  if (
    !run ||
    !Array.isArray(run.articles) ||
    !Array.isArray(run.config?.providers) ||
    !Array.isArray(records)
  ) {
    throw new TypeError("Expected a run manifest and article records.");
  }
  if (
    !["all", "accepted", "unreviewed"].includes(reviewStatus) ||
    !Number.isInteger(top) ||
    top < 1 ||
    top > 50
  ) {
    throw new RangeError("Invalid review filter or top count.");
  }
  const providers = new Set();
  for (const provider of run.config.providers) {
    if (!provider.id || providers.has(provider.id)) {
      throw new Error("Invalid or duplicate provider.");
    }
    providers.add(provider.id);
  }
  const indexed = new Map();
  for (const record of records) {
    if (!record?.id || indexed.has(record.id)) {
      throw new Error("Invalid or duplicate article record.");
    }
    indexed.set(record.id, record);
  }
  const coverage = {
    articles: run.articles.length,
    loadedArticles: 0,
    analyzedOriginals: 0,
    expectedProviderCells: run.articles.length * providers.size,
    capturedCells: 0,
    acceptedCells: 0,
    unreviewedCells: 0,
    pendingCells: 0,
    failedCells: 0,
    skippedCells: 0,
    attempts: 0,
    duplicateAnswerCells: 0,
    analyzablePairs: 0,
    includedPairs: 0,
    excludedByReviewFilter: 0,
  };
  const issues = [],
    pairs = [],
    seen = new Set();
  for (const entry of run.articles) {
    if (!entry.id || seen.has(entry.id)) {
      throw new Error("Invalid or duplicate manifest article.");
    }
    seen.add(entry.id);
    const record = indexed.get(entry.id);
    if (!record || record.loadError || !Array.isArray(record.rewrites)) {
      issues.push({ code: "unreadable_article", articleId: entry.id });
      coverage.pendingCells += providers.size;
      continue;
    }
    coverage.loadedArticles++;
    if (usableAnalysis(record.original?.analysis)) {
      coverage.analyzedOriginals++;
    }
    const validAttempts = [];
    coverage.attempts += record.rewrites.length;
    for (const attempt of record.rewrites) {
      if (
        !attempt ||
        !providers.has(attempt.provider) ||
        !["accepted", "unreviewed", "failed", "skipped"].includes(
          attempt.status,
        )
      ) {
        issues.push({ code: "invalid_attempt", articleId: entry.id });
        continue;
      }
      if (
        ["accepted", "unreviewed"].includes(attempt.status) &&
        (typeof attempt.text !== "string" || !attempt.text.trim())
      ) {
        issues.push({
          code: "invalid_attempt",
          articleId: entry.id,
          provider: attempt.provider,
        });
        continue;
      }
      validAttempts.push(attempt);
    }
    for (const provider of providers) {
      const attempts = [];
      let selected;
      let captured = 0;
      for (const attempt of validAttempts) {
        if (attempt.provider !== provider) {
          continue;
        }
        attempts.push(attempt);
        if (
          ["accepted", "unreviewed"].includes(attempt.status) &&
          typeof attempt.text === "string" &&
          attempt.text.trim()
        ) {
          selected = attempt;
          captured++;
        }
      }
      if (captured > 1) {
        coverage.duplicateAnswerCells++;
        issues.push({
          code: "duplicate_answers",
          articleId: entry.id,
          provider,
        });
      }
      if (!selected) {
        const last = attempts.at(-1);
        if (last?.status === "failed") {
          coverage.failedCells++;
        } else if (last?.status === "skipped") {
          coverage.skippedCells++;
        } else {
          coverage.pendingCells++;
        }
        continue;
      }
      coverage.capturedCells++;
      if (selected.status === "accepted") {
        coverage.acceptedCells++;
      } else {
        coverage.unreviewedCells++;
      }
      const original = record.original?.analysis,
        rewrite = selected.analysis;
      if (!usableAnalysis(original) || !usableAnalysis(rewrite)) {
        issues.push({
          code: "missing_analysis",
          articleId: entry.id,
          provider,
        });
        continue;
      }
      const originalFingerprint = original.sourceFingerprint || null,
        rewriteFingerprint = rewrite.sourceFingerprint || null;
      if (originalFingerprint !== rewriteFingerprint) {
        issues.push({
          code: "version_mismatch",
          articleId: entry.id,
          provider,
        });
        continue;
      }
      if (!originalFingerprint) {
        issues.push({ code: "unknown_version", articleId: entry.id, provider });
      }
      coverage.analyzablePairs++;
      if (reviewStatus !== "all" && selected.status !== reviewStatus) {
        coverage.excludedByReviewFilter++;
        continue;
      }
      pairs.push({
        articleId: entry.id,
        source: record.source?.source || entry.source,
        title: record.source?.title || entry.title || entry.id,
        provider,
        reviewStatus: selected.status,
        sourceFingerprint: originalFingerprint,
        modelLabel: selected.model?.visibleLabel || "unknown",
        modelVersionVerified: selected.model?.versionVerified === true,
        originalScore: original.score,
        rewriteScore: rewrite.score,
        difference: rewrite.score - original.score,
        originalWords: original.wordCount,
        rewriteWords: rewrite.wordCount,
        wordRatio: rewrite.wordCount / original.wordCount,
      });
    }
  }
  coverage.includedPairs = pairs.length;
  const grouped = new Map();
  for (const pair of pairs) {
    const key = JSON.stringify([
      pair.provider,
      pair.reviewStatus,
      pair.sourceFingerprint,
    ]);
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key).push(pair);
  }
  const groups = [];
  for (const group of grouped.values()) {
    groups.push(summarizeGroup(group));
  }
  groups.sort(
    /** Sort report groups predictably by provider, review state and code fingerprint.
     * @param {object} left First group.
     * @param {object} right Second group.
     * @returns {number} Stable lexical ordering. */
    (left, right) =>
      JSON.stringify([
        left.provider,
        left.reviewStatus,
        left.sourceFingerprint,
      ]).localeCompare(
        JSON.stringify([
          right.provider,
          right.reviewStatus,
          right.sourceFingerprint,
        ]),
      ),
  );
  const ranked = [...pairs].sort(
    /** Sort paired differences, breaking ties by article and provider.
     * @param {object} left First pair.
     * @param {object} right Second pair.
     * @returns {number} Ascending delta order. */
    (left, right) =>
      left.difference - right.difference ||
      (left.articleId + left.provider).localeCompare(
        right.articleId + right.provider,
      ),
  );
  return {
    schemaVersion: 1,
    generatedAt: now,
    reviewFilter: reviewStatus,
    coverage,
    groups,
    issues,
    pairs,
    largestDifferences: ranked.toReversed().slice(0, top),
    smallestDifferences: ranked.slice(0, top),
    limitations: {
      verifiedHumanOriginals: false,
      higherPercentIsDetectionAccuracy: false,
      modelVersionsGuaranteed: false,
      duplicatePolicy:
        "last_captured_answer_per_article_provider_then_review_filter",
    },
  };
}
