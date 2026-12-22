import type {
  AssessmentRun,
  Benchmark,
  EvaluationStatus,
  Issue,
  Measurement,
  PriorityLevel,
  Recommendation,
  RunClassificationDisagreement,
  RunMetricDiscrepancy,
} from "@/types/domain";

/** The assessment plan allows three to five active priority recommendations. */
export const ACTIVE_PRIORITY_MIN = 3;
export const ACTIVE_PRIORITY_MAX = 5;

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Rate per 100 words: (count / totalWords) * 100
 */
export function calculateRatePer100(
  count: number,
  totalWords: number,
  decimals = 2
): number | null {
  if (totalWords <= 0 || !Number.isFinite(count) || !Number.isFinite(totalWords)) {
    return null;
  }
  return roundTo((count / totalWords) * 100, decimals);
}

/**
 * Percentage: (numerator / denominator) * 100
 */
export function calculatePercentage(
  numerator: number,
  denominator: number,
  decimals = 1
): number | null {
  if (denominator <= 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) {
    return null;
  }
  return roundTo((numerator / denominator) * 100, decimals);
}

/**
 * Articulation rate (WPM) = words / (actual speaking seconds / 60)
 */
export function calculateArticulationRate(
  words: number,
  actualSpeakingSeconds: number
): number | null {
  if (actualSpeakingSeconds <= 0 || words < 0) return null;
  return roundTo(words / (actualSpeakingSeconds / 60), 1);
}

/**
 * Recording-level speaking rate (WPM) = words / (total recording seconds / 60)
 */
export function calculateRecordingRate(
  words: number,
  recordingDurationSeconds: number
): number | null {
  if (recordingDurationSeconds <= 0 || words < 0) return null;
  return roundTo(words / (recordingDurationSeconds / 60), 1);
}

/**
 * Speech time percentage = (actual speaking seconds / total recording seconds) * 100
 */
export function calculateSpeechTimePct(
  actualSpeakingSeconds: number,
  recordingDurationSeconds: number
): number | null {
  return calculatePercentage(actualSpeakingSeconds, recordingDurationSeconds, 1);
}

export interface BenchmarkEvaluation {
  status: EvaluationStatus;
  label: string;
  attainmentPct: number | null; // Mathematically justified attainment (0-100) or null
  gapToTarget: number | null;
  meetsTarget: boolean | null;
}

/**
 * Evaluates a single measurement against an independent versioned benchmark.
 * Never fabricates attainment for unassessed or descriptive metrics.
 */
export function evaluateBenchmark(
  measurement: Pick<
    Measurement,
    "numericValue" | "verificationStatus" | "isDescriptiveOnly"
  > | null | undefined,
  benchmark: Benchmark | null | undefined
): BenchmarkEvaluation {
  if (
    !measurement ||
    measurement.numericValue === null ||
    measurement.numericValue === undefined ||
    measurement.verificationStatus === "not_assessed"
  ) {
    return {
      status: "not_assessed",
      label: "Not assessed",
      attainmentPct: null,
      gapToTarget: null,
      meetsTarget: null,
    };
  }

  if (measurement.isDescriptiveOnly || measurement.verificationStatus === "descriptive_only") {
    return {
      status: "descriptive",
      label: "Descriptive only",
      attainmentPct: null,
      gapToTarget: null,
      meetsTarget: null,
    };
  }

  if (!benchmark || benchmark.isExploratory) {
    return {
      status: "informational",
      label: "No active target",
      attainmentPct: null,
      gapToTarget: null,
      meetsTarget: null,
    };
  }

  const value = measurement.numericValue;
  const target = benchmark.targetValue;

  if (benchmark.direction === "lower") {
    const meets = value <= target;
    const gap = roundTo(value - target, 2);
    // For lower-is-better: if value <= target -> 100%; otherwise target / value (bounded 0..100)
    const attainment =
      meets ? 100 : value > 0 ? roundTo(Math.max(0, Math.min(100, (target / value) * 100)), 1) : 0;

    if (meets) {
      return {
        status: "meets_target",
        label: "Meets provisional target",
        attainmentPct: 100,
        gapToTarget: gap,
        meetsTarget: true,
      };
    }

    // Serious problem if >= 1.5x ceiling, otherwise needs attention
    const severe = target > 0 ? value >= target * 1.5 : value > 0;
    return {
      status: severe ? "serious_problem" : "needs_attention",
      label: severe ? "Serious gap" : "Needs attention",
      attainmentPct: attainment,
      gapToTarget: gap,
      meetsTarget: false,
    };
  } else {
    const meets = value >= target;
    const gap = roundTo(value - target, 2);
    const attainment =
      target > 0 ? roundTo(Math.max(0, Math.min(100, (value / target) * 100)), 1) : null;

    if (meets) {
      return {
        status: "meets_target",
        label: "Meets provisional target",
        attainmentPct: 100,
        gapToTarget: gap,
        meetsTarget: true,
      };
    }

    const severe = target > 0 ? value < target * 0.78 : false;
    return {
      status: severe ? "serious_problem" : "needs_attention",
      label: severe ? "Serious gap" : "Needs attention",
      attainmentPct: attainment,
      gapToTarget: gap,
      meetsTarget: false,
    };
  }
}

/**
 * Weighted issue priority score (0-100 scale) based on:
 * frequency, severity, persistence, communication impact, professional relevance.
 */
export function calculateIssuePriorityScore(issue: Pick<
  Issue,
  | "frequency"
  | "severityScore"
  | "persistenceScore"
  | "communicationImpactScore"
  | "professionalRelevanceScore"
>): number {
  const freqNormalized = Math.min(5, Math.max(1, issue.frequency / 6));
  const weighted =
    freqNormalized * 0.22 +
    issue.severityScore * 0.22 +
    issue.persistenceScore * 0.18 +
    issue.communicationImpactScore * 0.22 +
    issue.professionalRelevanceScore * 0.16;
  return roundTo((weighted / 5) * 100, 1);
}

/**
 * Weighted recommendation score including ease of improvement.
 */
export function calculateRecommendationPriorityScore(rec: Pick<
  Recommendation,
  | "frequencyScore"
  | "severityScore"
  | "persistenceScore"
  | "communicationImpactScore"
  | "professionalRelevanceScore"
  | "easeOfImprovementScore"
>): number {
  const weighted =
    rec.frequencyScore * 0.2 +
    rec.severityScore * 0.18 +
    rec.persistenceScore * 0.15 +
    rec.communicationImpactScore * 0.2 +
    rec.professionalRelevanceScore * 0.15 +
    rec.easeOfImprovementScore * 0.12;
  return roundTo((weighted / 5) * 100, 1);
}

/**
 * P1 / P2 / P3 band for a weighted score on the 0-100 scale:
 * score >= 70 is P1, >= 45 is P2, otherwise P3.
 */
export function priorityLevelFromScore(score: number): PriorityLevel {
  if (!Number.isFinite(score)) return "P3";
  if (score >= 70) return "P1";
  if (score >= 45) return "P2";
  return "P3";
}

/** Issue level derived from the existing weighted issue score. */
export function deriveIssueLevel(issue: Pick<
  Issue,
  | "frequency"
  | "severityScore"
  | "persistenceScore"
  | "communicationImpactScore"
  | "professionalRelevanceScore"
>): PriorityLevel {
  return priorityLevelFromScore(calculateIssuePriorityScore(issue));
}

/** Recommendation level derived from the existing weighted recommendation score. */
export function deriveRecommendationLevel(rec: Pick<
  Recommendation,
  | "frequencyScore"
  | "severityScore"
  | "persistenceScore"
  | "communicationImpactScore"
  | "professionalRelevanceScore"
  | "easeOfImprovementScore"
>): PriorityLevel {
  return priorityLevelFromScore(calculateRecommendationPriorityScore(rec));
}

export interface RunComparisonResult {
  discrepancies: RunMetricDiscrepancy[];
  classificationDisagreements: RunClassificationDisagreement[];
  agreementCount: number;
  discrepancyCount: number;
  missingCount: number;
  agreementStatus: "full_agreement" | "review_required" | "incomplete";
}

/**
 * Compares immutable Run A and Run B snapshots side by side.
 * NEVER averages disagreements automatically.
 */
export function compareAssessmentRuns(
  runA: AssessmentRun | undefined,
  runB: AssessmentRun | undefined
): RunComparisonResult {
  if (!runA || !runB) {
    return {
      discrepancies: [],
      classificationDisagreements: [],
      agreementCount: 0,
      discrepancyCount: 0,
      missingCount: 0,
      agreementStatus: "incomplete",
    };
  }

  const allMetricKeys = new Set<string>([
    ...runA.metricsSnapshot.map((m) => m.metricKey),
    ...runB.metricsSnapshot.map((m) => m.metricKey),
  ]);

  const mapA = new Map(runA.metricsSnapshot.map((m) => [m.metricKey, m]));
  const mapB = new Map(runB.metricsSnapshot.map((m) => [m.metricKey, m]));

  const discrepancies: RunMetricDiscrepancy[] = [];
  let agreementCount = 0;
  let discrepancyCount = 0;
  let missingCount = 0;

  for (const key of allMetricKeys) {
    const a = mapA.get(key);
    const b = mapB.get(key);
    const ref = a ?? b!;

    const aVal = a?.numericValue ?? null;
    const bVal = b?.numericValue ?? null;
    const aNum = a?.numerator ?? null;
    const bNum = b?.numerator ?? null;
    const aDen = a?.denominator ?? null;
    const bDen = b?.denominator ?? null;

    if (aVal === null || bVal === null) {
      if (aVal === null && bVal === null) {
        // Both explicitly not assessed
        discrepancies.push({
          metricKey: key,
          metricName: ref.metricName,
          categorySlug: ref.categorySlug,
          unit: ref.unit,
          runAValue: null,
          runBValue: null,
          runANumerator: aNum,
          runADenominator: aDen,
          runBNumerator: bNum,
          runBDenominator: bDen,
          difference: null,
          countDifference: null,
          status: "match",
          needsManualReview: false,
        });
        agreementCount++;
      } else {
        missingCount++;
        discrepancies.push({
          metricKey: key,
          metricName: ref.metricName,
          categorySlug: ref.categorySlug,
          unit: ref.unit,
          runAValue: aVal,
          runBValue: bVal,
          runANumerator: aNum,
          runADenominator: aDen,
          runBNumerator: bNum,
          runBDenominator: bDen,
          difference: null,
          countDifference:
            aNum !== null && bNum !== null ? roundTo(aNum - bNum, 2) : null,
          status: "missing_data",
          needsManualReview: true,
        });
      }
      continue;
    }

    const diff = roundTo(aVal - bVal, 2);
    const countDiff =
      aNum !== null && bNum !== null ? roundTo(aNum - bNum, 2) : null;
    const hasDiff = Math.abs(diff) > 0.001 || (countDiff !== null && Math.abs(countDiff) > 0);

    if (hasDiff) {
      discrepancyCount++;
    } else {
      agreementCount++;
    }

    discrepancies.push({
      metricKey: key,
      metricName: ref.metricName,
      categorySlug: ref.categorySlug,
      unit: ref.unit,
      runAValue: aVal,
      runBValue: bVal,
      runANumerator: aNum,
      runADenominator: aDen,
      runBNumerator: bNum,
      runBDenominator: bDen,
      difference: diff,
      countDifference: countDiff,
      status: hasDiff ? "metric_diff" : "match",
      needsManualReview: hasDiff,
    });
  }

  // Classification disagreements
  const allClassKeys = new Set<string>([
    ...runA.classificationsSnapshot.map((c) => c.itemKey),
    ...runB.classificationsSnapshot.map((c) => c.itemKey),
  ]);
  const classA = new Map(runA.classificationsSnapshot.map((c) => [c.itemKey, c]));
  const classB = new Map(runB.classificationsSnapshot.map((c) => [c.itemKey, c]));
  const classificationDisagreements: RunClassificationDisagreement[] = [];

  for (const key of allClassKeys) {
    const a = classA.get(key);
    const b = classB.get(key);
    if (!a || !b || a.classification !== b.classification) {
      const ref = a ?? b!;
      classificationDisagreements.push({
        itemKey: key,
        categorySlug: ref.categorySlug,
        label: ref.label,
        runAClassification: a?.classification ?? null,
        runBClassification: b?.classification ?? null,
        example: a?.example ?? b?.example,
      });
    }
  }

  const needsReview =
    discrepancyCount > 0 || missingCount > 0 || classificationDisagreements.length > 0;

  return {
    discrepancies,
    classificationDisagreements,
    agreementCount,
    discrepancyCount,
    missingCount,
    agreementStatus: needsReview ? "review_required" : "full_agreement",
  };
}
