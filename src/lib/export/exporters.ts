import { evaluateBenchmark } from "@/lib/calculations/metrics";
import type {
  Benchmark,
  DashboardState,
  Measurement,
  PriorityLevel,
} from "@/types/domain";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (str.includes('"') || str.includes(",") || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(
  headers: string[],
  rows: Array<Record<string, unknown>>
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) =>
    headers.map((header) => escapeCsvCell(row[header])).join(",")
  );
  return [headerLine, ...bodyLines].join("\n");
}

export function buildFullDatasetExport(
  state: DashboardState,
  exportedAt = new Date().toISOString()
) {
  return {
    exportedAt,
    schemaVersion: state.schemaVersion,
    dataMode: state.isDemoMode ? "local_demo_historical_example" : "supabase_live",
    note: "All numeric B2 benchmarks are operational/provisional targets, not official CEFR thresholds. Missing/unassessed categories are preserved as null/not_assessed.",
    categories: state.categories,
    benchmarks: state.benchmarks,
    assessments: state.assessments,
    assessmentRuns: state.assessmentRuns,
    measurements: state.measurements,
    issues: state.issues,
    issueExamples: state.issueExamples,
    vocabularyEntries: state.vocabularyEntries,
    recommendations: state.recommendations,
    practiceSessions: state.practiceSessions,
    verificationResults: state.verificationResults,
    auditLogs: state.auditLogs,
    categoryDetails: {
      grammarBreakdowns: state.grammarBreakdowns,
      sentenceDetails: state.sentenceDetails,
      activationTestItems: state.activationTestItems,
      linkingRelationships: state.linkingRelationships,
      fluencyDetails: state.fluencyDetails,
      concisenessSamples: state.concisenessSamples,
    },
  };
}

export function buildReportRows(
  state: DashboardState,
  reportType:
    | "full"
    | "category"
    | "issue"
    | "vocabulary"
    | "progress"
    | "practice",
  generatedAt?: string
): { headers: string[]; rows: Array<Record<string, unknown>>; jsonData: unknown } {
  const ts = generatedAt ?? "";
  switch (reportType) {
    case "category": {
      const headers = [
        "category",
        "metricKey",
        "metricName",
        "numericValue",
        "unit",
        "numerator",
        "denominator",
        "verificationStatus",
        "benchmarkVersion",
        "confidence",
        "limitations",
        "isDescriptiveOnly",
        "sourceRunLabel",
      ];
      const rows = state.measurements.map((m) => ({
        category: m.categorySlug,
        metricKey: m.metricKey,
        metricName: m.metricName,
        numericValue: m.numericValue ?? "Not assessed",
        unit: m.unit,
        numerator: m.numerator ?? "",
        denominator: m.denominator ?? "",
        verificationStatus: m.verificationStatus,
        benchmarkVersion: m.benchmarkVersion ?? "",
        confidence: m.confidence ?? "not recorded",
        limitations: m.limitations ?? "not recorded",
        isDescriptiveOnly: m.isDescriptiveOnly,
        sourceRunLabel: m.sourceRunLabel,
      }));
      return {
        headers,
        rows,
        jsonData: {
          reportType: "category",
          generatedAt: ts,
          categories: state.categories,
          measurements: state.measurements,
          benchmarks: state.benchmarks,
        },
      };
    }
    case "issue": {
      const headers = [
        "issueCode",
        "category",
        "subcategory",
        "title",
        "priority",
        "level",
        "benchmarkVersion",
        "status",
        "frequency",
        "errorRate",
        "errorRateUnit",
        "firstDetectedDate",
        "lastDetectedDate",
        "originalExample",
        "markedExample",
        "correctedExample",
      ];
      const rows = state.issues.map((i) => ({
        issueCode: i.issueCode,
        category: i.categorySlug,
        subcategory: i.subcategory,
        title: i.title,
        priority: i.priority,
        level: i.level,
        benchmarkVersion: i.benchmarkVersion ?? "not recorded",
        status: i.status,
        frequency: i.frequency,
        errorRate: i.errorRate ?? "",
        errorRateUnit: i.errorRateUnit ?? "",
        firstDetectedDate: i.firstDetectedDate,
        lastDetectedDate: i.lastDetectedDate,
        originalExample: i.originalExample,
        markedExample: i.markedExample ?? i.originalExample,
        correctedExample: i.correctedExample,
      }));
      return {
        headers,
        rows,
        jsonData: {
          reportType: "issue",
          generatedAt: ts,
          issues: state.issues,
          issueExamples: state.issueExamples,
        },
      };
    }
    case "vocabulary": {
      const headers = [
        "bankType",
        "expression",
        "meaning",
        "arabicTranslation",
        "category",
        "practiceStatus",
        "spontaneousUseVerified",
        "spontaneousUseDate",
        "originalExpression",
        "context",
        "dateAdded",
      ];
      const rows = state.vocabularyEntries.map((v) => ({
        bankType: v.bankType,
        expression: v.expression,
        meaning: v.meaning,
        arabicTranslation: v.arabicTranslation ?? "",
        category: v.categorySlug,
        practiceStatus: v.practiceStatus,
        spontaneousUseVerified: v.spontaneousUseVerified,
        spontaneousUseDate: v.spontaneousUseDate ?? "",
        originalExpression: v.originalExpression ?? "",
        context: v.context,
        dateAdded: v.dateAdded,
      }));
      return {
        headers,
        rows,
        jsonData: {
          reportType: "vocabulary",
          generatedAt: ts,
          vocabularyEntries: state.vocabularyEntries,
        },
      };
    }
    case "progress": {
      const headers = [
        "assessmentName",
        "assessmentDate",
        "status",
        "totalWordCount",
        "recordingDurationSeconds",
        "actualSpeakingSeconds",
        "isDemo",
        "metricKey",
        "numericValue",
        "numerator",
        "denominator",
        "unit",
      ];
      const rows = state.assessments.flatMap((a) => {
        const ms = state.measurements.filter((m) => m.assessmentId === a.id);
        if (ms.length === 0) {
          return [
            {
              assessmentName: a.name,
              assessmentDate: a.assessmentDate,
              status: a.status,
              totalWordCount: a.totalWordCount,
              recordingDurationSeconds: a.recordingDurationSeconds,
              actualSpeakingSeconds: a.actualSpeakingSeconds,
              isDemo: a.isDemo,
              metricKey: "none",
              numericValue: "Not assessed",
              numerator: "",
              denominator: "",
              unit: "",
            },
          ];
        }
        return ms.map((m) => ({
          assessmentName: a.name,
          assessmentDate: a.assessmentDate,
          status: a.status,
          totalWordCount: a.totalWordCount,
          recordingDurationSeconds: a.recordingDurationSeconds,
          actualSpeakingSeconds: a.actualSpeakingSeconds,
          isDemo: a.isDemo,
          metricKey: m.metricKey,
          numericValue: m.numericValue ?? "Not assessed",
          numerator: m.numerator ?? "",
          denominator: m.denominator ?? "",
          unit: m.unit,
        }));
      });
      return {
        headers,
        rows,
        jsonData: {
          reportType: "progress",
          generatedAt: ts,
          assessments: state.assessments,
          measurements: state.measurements,
          verificationResults: state.verificationResults,
        },
      };
    }
    case "practice": {
      const headers = [
        "sessionDate",
        "recommendationTitle",
        "durationMinutes",
        "reviewCompleted",
        "targetedExerciseCompleted",
        "spontaneousSpeakingCompleted",
        "verificationCompleted",
        "selfRating",
        "notes",
      ];
      const recMap = new Map(state.recommendations.map((r) => [r.id, r.title]));
      const rows = state.practiceSessions.map((p) => ({
        sessionDate: p.sessionDate,
        recommendationTitle: recMap.get(p.recommendationId) ?? p.recommendationId,
        durationMinutes: p.durationMinutes,
        reviewCompleted: p.reviewCompleted,
        targetedExerciseCompleted: p.targetedExerciseCompleted,
        spontaneousSpeakingCompleted: p.spontaneousSpeakingCompleted,
        verificationCompleted: p.verificationCompleted,
        selfRating: p.selfRating ?? "",
        notes: p.notes ?? "",
      }));
      return {
        headers,
        rows,
        jsonData: {
          reportType: "practice",
          generatedAt: ts,
          recommendations: state.recommendations,
          practiceSessions: state.practiceSessions,
          verificationResults: state.verificationResults,
        },
      };
    }
    case "full":
    default: {
      const headers = [
        "assessmentId",
        "assessmentDate",
        "category",
        "metricKey",
        "metricName",
        "numericValue",
        "numerator",
        "denominator",
        "unit",
        "verificationStatus",
        "confidence",
        "limitations",
        "sourceRunLabel",
      ];
      const dateMap = new Map(state.assessments.map((a) => [a.id, a.assessmentDate]));
      const rows = state.measurements.map((m) => ({
        assessmentId: m.assessmentId,
        assessmentDate: dateMap.get(m.assessmentId) ?? "",
        category: m.categorySlug,
        metricKey: m.metricKey,
        metricName: m.metricName,
        numericValue: m.numericValue ?? "Not assessed",
        numerator: m.numerator ?? "",
        denominator: m.denominator ?? "",
        unit: m.unit,
        verificationStatus: m.verificationStatus,
        confidence: m.confidence ?? "not recorded",
        limitations: m.limitations ?? "not recorded",
        sourceRunLabel: m.sourceRunLabel,
      }));
      return {
        headers,
        rows,
        jsonData: buildFullDatasetExport(state, ts),
      };
    }
  }
}

/* ------------------------------------------------------------------ *
 * Assessment-plan deliverables A-J
 *
 * Each deliverable exports its own CSV and JSON built only from data the
 * dashboard already stores. Nothing is invented and no seeded number is
 * recalculated differently: scores and benchmark evaluations reuse the
 * existing functions in src/lib/calculations/metrics.ts.
 * ------------------------------------------------------------------ */

export type PlanDeliverableKey =
  | "verified_dataset"
  | "grammar_report"
  | "vocabulary_report"
  | "structure_report"
  | "linking_report"
  | "fluency_report"
  | "conciseness_report"
  | "historical_report"
  | "b2_comparison"
  | "learning_recommendations";

export interface PlanDeliverableMeta {
  key: PlanDeliverableKey;
  label: string;
  description: string;
}

/** The ten deliverables the assessment plan requires, in plan order. */
export const PLAN_DELIVERABLES: PlanDeliverableMeta[] = [
  {
    key: "verified_dataset",
    label: "A Verified dataset",
    description:
      "Every verified measurement with its numerator, denominator, benchmark version, confidence and limitations.",
  },
  {
    key: "grammar_report",
    label: "B Grammar report",
    description:
      "Grammar control measurements plus the local error-type breakdown with examples and rules.",
  },
  {
    key: "vocabulary_report",
    label: "C Vocabulary report",
    description:
      "Activation and precision measurements, the 40-situation retrieval test items and both vocabulary banks.",
  },
  {
    key: "structure_report",
    label: "D Structure report",
    description:
      "Sentence construction measurements, sentence-type and clause counts, and the structural breakdown.",
  },
  {
    key: "linking_report",
    label: "E Linking report",
    description:
      "Linking flexibility measurements and each relationship type with its expressions and opportunities.",
  },
  {
    key: "fluency_report",
    label: "F Fluency report",
    description:
      "Fluency measurements, pause and filler counts, and the behavioral B2 descriptors.",
  },
  {
    key: "conciseness_report",
    label: "G Conciseness report",
    description:
      "Conciseness measurements and every reformulation sample with its word counts.",
  },
  {
    key: "historical_report",
    label: "H Historical report",
    description:
      "Every measurement across all assessments with dates and verification states, preserving raw counts.",
  },
  {
    key: "b2_comparison",
    label: "I B2 comparison",
    description:
      "Each measurement set against its active provisional B2 benchmark with attainment, gap and status.",
  },
  {
    key: "learning_recommendations",
    label: "J Learning recommendations",
    description:
      "Recommendations with their P1/P2/P3 level, linked issue, practice sessions and verification results.",
  },
];

const DETAIL_HEADERS = [
  "recordType",
  "label",
  "count",
  "value",
  "unit",
  "benchmarkVersion",
  "confidence",
  "limitations",
  "note",
  "example",
];

function detailRow(input: {
  recordType: string;
  label: string;
  count?: unknown;
  value?: unknown;
  unit?: string;
  benchmarkVersion?: string | null;
  confidence?: string | null;
  limitations?: string | null;
  note?: string;
  example?: string;
}): Record<string, unknown> {
  return {
    recordType: input.recordType,
    label: input.label,
    count: input.count ?? "",
    value: input.value ?? "",
    unit: input.unit ?? "",
    benchmarkVersion: input.benchmarkVersion ?? "",
    confidence: input.confidence ?? "",
    limitations: input.limitations ?? "",
    note: input.note ?? "",
    example: input.example ?? "",
  };
}

function measurementDetailRows(measurements: Measurement[]): Array<Record<string, unknown>> {
  return measurements.map((m) =>
    detailRow({
      recordType: "measurement",
      label: m.metricName,
      count: m.numerator ?? "",
      value: m.numericValue ?? "Not assessed",
      unit: m.unit,
      benchmarkVersion: m.benchmarkVersion ?? "not recorded",
      confidence: m.confidence ?? "not recorded",
      limitations: m.limitations ?? "not recorded",
      note: m.notes ?? "",
      example:
        m.denominator !== null && m.denominator !== undefined
          ? `denominator: ${m.denominator}`
          : "",
    })
  );
}

function measurementsFor(state: DashboardState, slug: string): Measurement[] {
  return state.measurements.filter((m) => m.categorySlug === slug);
}

function activeBenchmarkFor(state: DashboardState, metricKey: string): Benchmark | undefined {
  return state.benchmarks.find((b) => b.metricKey === metricKey && b.isActive);
}

export function buildPlanDeliverable(
  state: DashboardState,
  key: PlanDeliverableKey,
  generatedAt = ""
): { headers: string[]; rows: Array<Record<string, unknown>>; jsonData: unknown } {
  const deliverable = PLAN_DELIVERABLES.find((d) => d.key === key);
  const base = {
    reportType: key,
    deliverable: deliverable?.label ?? key,
    generatedAt,
    dataMode: state.isDemoMode ? "local_demo_historical_example" : "supabase_live",
    note: "All numeric B2 benchmarks are operational/provisional targets, not official CEFR thresholds.",
  };

  switch (key) {
    case "verified_dataset": {
      const verified = state.measurements.filter((m) => m.verificationStatus === "verified");
      const assessments = new Map(state.assessments.map((a) => [a.id, a]));
      const headers = [
        "assessmentId",
        "assessmentName",
        "assessmentDate",
        "category",
        "metricKey",
        "metricName",
        "numericValue",
        "unit",
        "numerator",
        "denominator",
        "benchmarkVersion",
        "confidence",
        "limitations",
        "sourceRunLabel",
        "isPrimary",
      ];
      const rows = verified.map((m) => {
        const assessment = assessments.get(m.assessmentId);
        return {
          assessmentId: m.assessmentId,
          assessmentName: assessment?.name ?? "",
          assessmentDate: assessment?.assessmentDate ?? "",
          category: m.categorySlug,
          metricKey: m.metricKey,
          metricName: m.metricName,
          numericValue: m.numericValue ?? "Not assessed",
          unit: m.unit,
          numerator: m.numerator ?? "",
          denominator: m.denominator ?? "",
          benchmarkVersion: m.benchmarkVersion ?? "not recorded",
          confidence: m.confidence ?? "not recorded",
          limitations: m.limitations ?? "not recorded",
          sourceRunLabel: m.sourceRunLabel,
          isPrimary: m.isPrimary,
        };
      });
      return {
        headers,
        rows,
        jsonData: {
          ...base,
          assessments: state.assessments,
          benchmarks: state.benchmarks,
          measurements: verified,
        },
      };
    }

    case "grammar_report": {
      const measurements = measurementsFor(state, "grammar-control");
      const breakdownRows = Object.values(state.grammarBreakdowns).flatMap((breakdowns) =>
        breakdowns.map((b) =>
          detailRow({
            recordType: "error_type",
            label: b.label,
            count: b.count,
            value: b.ratePer100Words,
            unit: "errors / 100w",
            note: `self-corrected: ${b.selfCorrectedCount}; rule: ${b.rule}`,
            example: `${b.exampleOriginal} -> ${b.exampleCorrected}`,
          })
        )
      );
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...breakdownRows],
        jsonData: {
          ...base,
          measurements,
          grammarBreakdowns: state.grammarBreakdowns,
          issues: state.issues.filter((i) => i.categorySlug === "grammar-control"),
          benchmarks: state.benchmarks.filter((b) => b.categorySlug === "grammar-control"),
        },
      };
    }

    case "vocabulary_report": {
      const measurements = [
        ...measurementsFor(state, "vocabulary-activation"),
        ...measurementsFor(state, "vocabulary-precision"),
      ];
      const entryRows = state.vocabularyEntries.map((v) =>
        detailRow({
          recordType: "vocabulary_entry",
          label: v.expression,
          value: v.practiceStatus,
          unit: v.bankType,
          note: `${v.meaning}${v.arabicTranslation ? ` (${v.arabicTranslation})` : ""}; context: ${v.context}`,
          example: v.example,
        })
      );
      const retrievalRows = state.activationTestItems.map((item) =>
        detailRow({
          recordType: "retrieval_item",
          label: item.situationPrompt,
          value: item.result,
          unit: "retrieval test",
          note: `cause: ${item.cause ?? "none"}; intended: ${item.intendedMeaning}`,
          example: item.actualExpression ?? item.betterExpression ?? "",
        })
      );
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...entryRows, ...retrievalRows],
        jsonData: {
          ...base,
          measurements,
          vocabularyEntries: state.vocabularyEntries,
          activationTestItems: state.activationTestItems,
          benchmarks: state.benchmarks.filter(
            (b) =>
              b.categorySlug === "vocabulary-activation" || b.categorySlug === "vocabulary-precision"
          ),
        },
      };
    }

    case "structure_report": {
      const measurements = measurementsFor(state, "sentence-construction");
      const detailRows: Array<Record<string, unknown>> = [];
      for (const details of Object.values(state.sentenceDetails)) {
        Object.entries(details.sentenceTypes).forEach(([label, count]) => {
          detailRows.push(detailRow({ recordType: "sentence_type", label, count }));
        });
        Object.entries(details.clauses).forEach(([label, count]) => {
          detailRows.push(detailRow({ recordType: "clause", label, count }));
        });
        details.structuralBreakdown.forEach((item) => {
          detailRows.push(
            detailRow({
              recordType: "structural_breakdown",
              label: item.label,
              count: item.count,
              example: item.example,
            })
          );
        });
        detailRows.push(
          detailRow({
            recordType: "note",
            label: "openings variety",
            note: details.openingsVarietyNote,
          })
        );
        detailRows.push(
          detailRow({
            recordType: "note",
            label: "clause combinations",
            note: details.clauseCombinationsNote,
          })
        );
      }
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...detailRows],
        jsonData: {
          ...base,
          measurements,
          sentenceDetails: state.sentenceDetails,
          issues: state.issues.filter((i) => i.categorySlug === "sentence-construction"),
          benchmarks: state.benchmarks.filter((b) => b.categorySlug === "sentence-construction"),
        },
      };
    }

    case "linking_report": {
      const measurements = measurementsFor(state, "linking-flexibility");
      const relationshipRows = Object.values(state.linkingRelationships).flatMap((entries) =>
        entries.map((entry) =>
          detailRow({
            recordType: "relationship_type",
            label: entry.label,
            count: entry.frequency,
            value: entry.correctnessPct ?? "Not assessed",
            unit: "% correct",
            note: `opportunities: ${entry.opportunities}; overused: ${entry.overuseFlag ? "yes" : "no"}; ${entry.note}`,
            example: [entry.expressionsUsed.join(", "), entry.alternativeExpressions.join(", ")]
              .filter(Boolean)
              .join(" | alternatives: "),
          })
        )
      );
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...relationshipRows],
        jsonData: {
          ...base,
          measurements,
          linkingRelationships: state.linkingRelationships,
          benchmarks: state.benchmarks.filter((b) => b.categorySlug === "linking-flexibility"),
        },
      };
    }

    case "fluency_report": {
      const measurements = measurementsFor(state, "fluency");
      const descriptorRows = Object.values(state.fluencyDetails).flatMap((details) => [
        detailRow({
          recordType: "timing",
          label: "recording vs speaking seconds",
          count: details.actualSpeakingSeconds,
          value: details.recordingDurationSeconds,
          unit: "seconds",
          note: `${details.totalWords} words; ${details.longPauseCount} pauses >= 2s; ${details.fillerCount} fillers`,
        }),
        ...details.behavioralDescriptors.map((descriptor) =>
          detailRow({
            recordType: "b2_descriptor",
            label: descriptor.criterion,
            value: descriptor.observedStatus,
            note: descriptor.evidenceNote,
            example: descriptor.b2Descriptor,
          })
        ),
      ]);
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...descriptorRows],
        jsonData: {
          ...base,
          measurements,
          fluencyDetails: state.fluencyDetails,
          benchmarks: state.benchmarks.filter((b) => b.categorySlug === "fluency"),
        },
      };
    }

    case "conciseness_report": {
      const measurements = measurementsFor(state, "conciseness");
      const sampleRows = state.concisenessSamples.map((sample) =>
        detailRow({
          recordType: "reformulation_sample",
          label: sample.topic,
          count: sample.originalWords,
          value: sample.reformulatedWords ?? "Not assessed",
          unit: "words",
          note: `ideas: ${sample.ideaCount}; meaning preserved: ${
            sample.meaningPreserved === null ? "not assessed" : sample.meaningPreserved ? "yes" : "no"
          }; ${sample.note}`,
          example: `${sample.originalExcerpt} -> ${sample.shortenedExcerpt ?? ""}`,
        })
      );
      return {
        headers: DETAIL_HEADERS,
        rows: [...measurementDetailRows(measurements), ...sampleRows],
        jsonData: {
          ...base,
          measurements,
          concisenessSamples: state.concisenessSamples,
          benchmarks: state.benchmarks.filter((b) => b.categorySlug === "conciseness"),
        },
      };
    }

    case "historical_report": {
      const assessments = new Map(state.assessments.map((a) => [a.id, a]));
      const headers = [
        "assessmentId",
        "assessmentName",
        "assessmentDate",
        "assessmentStatus",
        "category",
        "metricKey",
        "metricName",
        "numericValue",
        "unit",
        "numerator",
        "denominator",
        "benchmarkVersion",
        "confidence",
        "limitations",
        "verificationStatus",
        "sourceRunLabel",
      ];
      const rows = state.measurements.map((m) => {
        const assessment = assessments.get(m.assessmentId);
        return {
          assessmentId: m.assessmentId,
          assessmentName: assessment?.name ?? "",
          assessmentDate: assessment?.assessmentDate ?? "",
          assessmentStatus: assessment?.status ?? "",
          category: m.categorySlug,
          metricKey: m.metricKey,
          metricName: m.metricName,
          numericValue: m.numericValue ?? "Not assessed",
          unit: m.unit,
          numerator: m.numerator ?? "",
          denominator: m.denominator ?? "",
          benchmarkVersion: m.benchmarkVersion ?? "not recorded",
          confidence: m.confidence ?? "not recorded",
          limitations: m.limitations ?? "not recorded",
          verificationStatus: m.verificationStatus,
          sourceRunLabel: m.sourceRunLabel,
        };
      });
      return {
        headers,
        rows,
        jsonData: {
          ...base,
          assessments: state.assessments,
          measurements: state.measurements,
          verificationResults: state.verificationResults,
        },
      };
    }

    case "b2_comparison": {
      const headers = [
        "category",
        "metricKey",
        "metricName",
        "numericValue",
        "unit",
        "targetDisplay",
        "direction",
        "benchmarkVersion",
        "benchmarkStatus",
        "evaluationStatus",
        "attainmentPct",
        "gapToTarget",
        "meetsTarget",
        "confidence",
        "limitations",
      ];
      const rows = state.measurements.map((m) => {
        const benchmark = activeBenchmarkFor(state, m.metricKey);
        const evaluation = evaluateBenchmark(m, benchmark);
        return {
          category: m.categorySlug,
          metricKey: m.metricKey,
          metricName: m.metricName,
          numericValue: m.numericValue ?? "Not assessed",
          unit: m.unit,
          targetDisplay: benchmark?.targetDisplay ?? "no active target",
          direction: benchmark?.direction ?? "",
          benchmarkVersion: benchmark?.version ?? m.benchmarkVersion ?? "not recorded",
          benchmarkStatus: benchmark?.status ?? "none",
          evaluationStatus: evaluation.status,
          attainmentPct: evaluation.attainmentPct ?? "Not assessed",
          gapToTarget: evaluation.gapToTarget ?? "",
          meetsTarget:
            evaluation.meetsTarget === null ? "Not assessed" : evaluation.meetsTarget ? "yes" : "no",
          confidence: m.confidence ?? "not recorded",
          limitations: m.limitations ?? "not recorded",
        };
      });
      return {
        headers,
        rows,
        jsonData: {
          ...base,
          benchmarks: state.benchmarks,
          measurements: state.measurements,
        },
      };
    }

    case "learning_recommendations":
    default: {
      const headers = [
        "recommendationId",
        "level",
        "status",
        "priorityRank",
        "title",
        "issueCode",
        "category",
        "identifiedProblem",
        "evidence",
        "explanation",
        "targetedExercise",
        "speakingExercise",
        "successCriteria",
        "verificationDate",
        "result",
        "estimatedMinutesPerDay",
        "practiceSessionsLogged",
        "lastVerificationOutcome",
      ];
      const issueMap = new Map(state.issues.map((i) => [i.id, i]));
      const rows = state.recommendations.map((r) => {
        const issue = issueMap.get(r.issueId);
        const sessions = state.practiceSessions.filter((s) => s.recommendationId === r.id);
        const verification = state.verificationResults
          .filter((v) => v.recommendationId === r.id)
          .sort((a, b) => b.verificationDate.localeCompare(a.verificationDate))[0];
        const level: PriorityLevel = r.level;
        return {
          recommendationId: r.id,
          level,
          status: r.status,
          priorityRank: r.priorityRank ?? "",
          title: r.title,
          issueCode: issue?.issueCode ?? "",
          category: r.categorySlug,
          identifiedProblem: r.identifiedProblem,
          evidence: r.evidence,
          explanation: r.explanation,
          targetedExercise: r.targetedExercise,
          speakingExercise: r.speakingExercise,
          successCriteria: r.successCriteria,
          verificationDate: r.verificationDate ?? "",
          result: r.result ?? "",
          estimatedMinutesPerDay: r.estimatedMinutesPerDay,
          practiceSessionsLogged: sessions.length,
          lastVerificationOutcome: verification?.outcome ?? "not verified",
        };
      });
      return {
        headers,
        rows,
        jsonData: {
          ...base,
          recommendations: state.recommendations,
          issues: state.issues,
          practiceSessions: state.practiceSessions,
          verificationResults: state.verificationResults,
        },
      };
    }
  }
}

export function triggerDownload(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
