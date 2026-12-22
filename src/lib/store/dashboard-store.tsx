"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { INITIAL_DEMO_STATE } from "@/lib/data/seed-data";
import {
  ACTIVE_PRIORITY_MAX,
  ACTIVE_PRIORITY_MIN,
  compareAssessmentRuns,
  deriveIssueLevel,
} from "@/lib/calculations/metrics";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { makeId, todayIso } from "@/lib/utils";
import type {
  ActivationTestItem,
  Assessment,
  AssessmentRun,
  AuditLogEntry,
  Benchmark,
  CategorySlug,
  ConcisenessSample,
  DashboardState,
  DiscrepancyResolution,
  Issue,
  IssueExample,
  IssuePriority,
  IssueStatus,
  Measurement,
  PracticeSession,
  RecommendationStatus,
  VerificationResult,
  VocabularyEntry,
} from "@/types/domain";
import type { InstinctImportPayload } from "@/lib/validation/schemas";

const STORAGE_KEY = "english_progress_dashboard_state_v1";

interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface DashboardContextValue {
  state: DashboardState;
  isHydrated: boolean;
  isSupabaseEnabled: boolean;
  activeBenchmarkForMetric: (metricKey: string) => Benchmark | undefined;
  categoryBySlug: (slug: CategorySlug) => DashboardState["categories"][number] | undefined;
  // Assessments & dual-run approval
  importAssessmentRun: (payload: InstinctImportPayload) => ActionResult;
  saveDiscrepancyResolution: (
    assessmentId: string,
    resolution: DiscrepancyResolution
  ) => void;
  approveAssessment: (assessmentId: string, reviewerName: string) => ActionResult;
  deleteAssessment: (assessmentId: string) => void;
  // Issues
  createIssue: (input: Omit<Issue, "id" | "issueCode" | "categoryId" | "linkedRecommendationIds" | "evidenceReferences" | "firstDetectedDate" | "lastDetectedDate" | "isDemo" | "level">) => ActionResult;
  updateIssue: (issueId: string, patch: Partial<Pick<Issue, "status" | "priority" | "title" | "description" | "ruleExplanation">>) => void;
  deleteIssue: (issueId: string) => void;
  addIssueExample: (input: Omit<IssueExample, "id">) => void;
  // Vocabulary
  createVocabularyEntry: (input: Omit<VocabularyEntry, "id" | "categoryId" | "dateAdded" | "isDemo">) => ActionResult;
  updateVocabularyEntry: (entryId: string, patch: Partial<VocabularyEntry>) => ActionResult;
  deleteVocabularyEntry: (entryId: string) => void;
  // Recommendations & practice
  updateRecommendationStatus: (recId: string, status: RecommendationStatus) => ActionResult;
  createPracticeSession: (input: Omit<PracticeSession, "id" | "isDemo">) => void;
  deletePracticeSession: (sessionId: string) => void;
  recordVerificationResult: (input: Omit<VerificationResult, "id">) => void;
  // Benchmarks
  addBenchmarkVersion: (input: Omit<Benchmark, "id" | "categoryId" | "dateIntroduced" | "isActive" | "isExploratory">) => ActionResult;
  // Category-specific logs
  updateActivationTestItem: (itemId: string, patch: Partial<ActivationTestItem>) => void;
  addActivationTestItem: (input: Omit<ActivationTestItem, "id">) => void;
  addConcisenessSample: (input: Omit<ConcisenessSample, "id">) => void;
  updateConcisenessSample: (sampleId: string, patch: Partial<ConcisenessSample>) => void;
  // Reset
  resetToDemoData: () => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

function appendAudit(
  logs: AuditLogEntry[],
  entityType: string,
  entityId: string,
  action: string,
  reason?: string,
  previousValue?: unknown,
  newValue?: unknown
): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: makeId("aud"),
    actor: "Local User",
    entityType,
    entityId,
    action,
    reason,
    previousValue,
    newValue,
    createdAt: new Date().toISOString(),
  };
  return [entry, ...logs];
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DashboardState>(INITIAL_DEMO_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const isSupabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as DashboardState;
          if (
            parsed &&
            parsed.schemaVersion === INITIAL_DEMO_STATE.schemaVersion &&
            Array.isArray(parsed.categories)
          ) {
            setState(parsed);
          }
        }
      } catch {
        // Fallback to initial seed state if localStorage is corrupt or unavailable.
      } finally {
        setIsHydrated(true);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues safely.
    }
  }, [state, isHydrated]);

  const activeBenchmarkForMetric = useCallback(
    (metricKey: string) =>
      state.benchmarks.find((b) => b.metricKey === metricKey && b.isActive),
    [state.benchmarks]
  );

  const categoryBySlug = useCallback(
    (slug: CategorySlug) => state.categories.find((c) => c.slug === slug),
    [state.categories]
  );

  const importAssessmentRun = useCallback(
    (payload: InstinctImportPayload): ActionResult => {
      const targetAssessmentId = payload.targetAssessmentId;
      let createdId: string | undefined;
      let error: string | undefined;

      setState((prev) => {
        const existing = targetAssessmentId
          ? prev.assessments.find((a) => a.id === targetAssessmentId)
          : prev.assessments.find(
              (a) =>
                a.name.toLowerCase() === payload.assessment.name.toLowerCase() &&
                a.assessmentDate === payload.assessment.assessmentDate
            );

        let assessments = prev.assessments;
        let assessmentId: string;

        if (existing) {
          assessmentId = existing.id;
          const existingSameRun = prev.assessmentRuns.find(
            (r) => r.assessmentId === existing.id && r.runLabel === payload.run.runLabel
          );
          if (existingSameRun) {
            error = `Run ${payload.run.runLabel} already exists for "${existing.name}" and is immutable. Import as the other run or create a new assessment version.`;
            return prev;
          }
        } else {
          assessmentId = makeId("assess");
          const newAssessment: Assessment = {
            id: assessmentId,
            name: payload.assessment.name,
            assessmentDate: payload.assessment.assessmentDate,
            datasetDescription: payload.assessment.datasetDescription,
            sourceRecordings: payload.assessment.sourceRecordings,
            transcripts: payload.assessment.transcripts,
            totalWordCount: payload.assessment.totalWordCount,
            recordingDurationSeconds: payload.assessment.recordingDurationSeconds,
            actualSpeakingSeconds: payload.assessment.actualSpeakingSeconds,
            assessmentVersion: payload.assessment.assessmentVersion,
            status: payload.run.runLabel === "A" ? "awaiting_run_b" : "discrepancy_review",
            taskContext: payload.assessment.taskContext,
            isDemo: payload.isDemo ?? false,
            createdAt: new Date().toISOString(),
          };
          assessments = [newAssessment, ...assessments];
        }

        createdId = assessmentId;
        const newRun: AssessmentRun = {
          id: makeId("run"),
          assessmentId,
          runLabel: payload.run.runLabel,
          analyzerName: payload.run.analyzerName,
          analyzerVersion: payload.run.analyzerVersion,
          submittedAt: new Date().toISOString(),
          rawPayload: payload as unknown as Record<string, unknown>,
          metricsSnapshot: payload.measurements.map((m) => ({
            categorySlug: m.categorySlug,
            metricKey: m.metricKey,
            metricName: m.metricName,
            numericValue: m.numericValue,
            unit: m.unit,
            numerator: m.numerator ?? null,
            denominator: m.denominator ?? null,
            isDescriptiveOnly: m.isDescriptiveOnly,
            isPrimary: m.isPrimary,
            confidence: m.confidence ?? null,
            limitations: m.limitations ?? null,
            notes: m.notes,
          })),
          classificationsSnapshot: payload.classifications ?? [],
          notes: payload.run.notes,
          isImmutable: true,
        };

        const assessmentRuns = [...prev.assessmentRuns, newRun];
        const runA = assessmentRuns.find((r) => r.assessmentId === assessmentId && r.runLabel === "A");
        const runB = assessmentRuns.find((r) => r.assessmentId === assessmentId && r.runLabel === "B");

        const updatedAssessments = assessments.map((a) => {
          if (a.id !== assessmentId) return a;
          if (runA && runB) {
            return { ...a, status: "discrepancy_review" as const };
          }
          return { ...a, status: "awaiting_run_b" as const };
        });

        // Add optional vocabulary candidates without marking active
        let vocabularyEntries = prev.vocabularyEntries;
        if (payload.vocabularyCandidates?.length) {
          const addedVocab: VocabularyEntry[] = payload.vocabularyCandidates.map((vc) => {
            const cat = prev.categories.find((c) => c.slug === vc.categorySlug) ?? prev.categories[2];
            return {
              id: makeId("voc"),
              bankType: vc.bankType,
              expression: vc.expression,
              meaning: vc.meaning,
              arabicTranslation: vc.arabicTranslation,
              example: vc.example,
              context: vc.context,
              originalExpression: vc.originalExpression,
              categoryId: cat.id,
              categorySlug: vc.categorySlug,
              sourceIssueId: null,
              dateAdded: payload.assessment.assessmentDate,
              practiceStatus: "new",
              spontaneousUseVerified: false,
              isDemo: payload.isDemo ?? false,
            };
          });
          vocabularyEntries = [...addedVocab, ...vocabularyEntries];
        }

        // Add imported issue candidates
        let issues = prev.issues;
        if (payload.issues?.length) {
          const nextNum = prev.issues.length + 1;
          const addedIssues: Issue[] = payload.issues.map((ic, idx) => {
            const cat = prev.categories.find((c) => c.slug === ic.categorySlug) ?? prev.categories[0];
            const issueScores = {
              frequency: ic.frequency,
              severityScore: 3,
              persistenceScore: 3,
              communicationImpactScore: 3,
              professionalRelevanceScore: 3,
            };
            return {
              id: makeId("iss"),
              issueCode: `ISS-${String(nextNum + idx).padStart(3, "0")}`,
              categoryId: cat.id,
              categorySlug: ic.categorySlug,
              subcategory: ic.subcategory,
              title: ic.title,
              description: ic.description,
              originalExample: ic.originalExample,
              correctedExample: ic.correctedExample,
              benchmarkVersion: ic.benchmarkVersion ?? null,
              markedExample: ic.markedExample ?? null,
              ruleExplanation: ic.ruleExplanation,
              ...issueScores,
              errorRate: null,
              firstDetectedDate: payload.assessment.assessmentDate,
              lastDetectedDate: payload.assessment.assessmentDate,
              priority: ic.priority,
              level: deriveIssueLevel(issueScores),
              easeOfImprovementScore: 3,
              status: "open",
              linkedAssessmentId: assessmentId,
              evidenceReferences: [],
              linkedRecommendationIds: [],
              isDemo: payload.isDemo ?? false,
            };
          });
          issues = [...addedIssues, ...issues];
        }

        const auditLogs = appendAudit(
          prev.auditLogs,
          "assessment_run",
          newRun.id,
          `import_run_${payload.run.runLabel}`,
          `Imported immutable Run ${payload.run.runLabel} from ${payload.source} (${payload.run.analyzerName}).`
        );

        return {
          ...prev,
          assessments: updatedAssessments,
          assessmentRuns,
          issues,
          vocabularyEntries,
          auditLogs,
        };
      });

      if (error) return { ok: false, error };
      return { ok: true, id: createdId };
    },
    []
  );

  const saveDiscrepancyResolution = useCallback(
    (assessmentId: string, resolution: DiscrepancyResolution) => {
      setState((prev) => {
        const existingForAssess = prev.pendingDiscrepancyResolutions[assessmentId] ?? {};
        return {
          ...prev,
          pendingDiscrepancyResolutions: {
            ...prev.pendingDiscrepancyResolutions,
            [assessmentId]: {
              ...existingForAssess,
              [resolution.metricKey]: resolution,
            },
          },
          auditLogs: appendAudit(
            prev.auditLogs,
            "discrepancy_resolution",
            `${assessmentId}:${resolution.metricKey}`,
            `resolve_${resolution.selectedSource}`,
            resolution.reason,
            undefined,
            resolution
          ),
        };
      });
    },
    []
  );

  const approveAssessment = useCallback(
    (assessmentId: string, reviewerName: string): ActionResult => {
      let err: string | undefined;

      setState((prev) => {
        const assessment = prev.assessments.find((a) => a.id === assessmentId);
        if (!assessment) {
          err = "Assessment not found.";
          return prev;
        }
        const runA = prev.assessmentRuns.find((r) => r.assessmentId === assessmentId && r.runLabel === "A");
        const runB = prev.assessmentRuns.find((r) => r.assessmentId === assessmentId && r.runLabel === "B");
        if (!runA || !runB) {
          err = "Both Run A and Run B are required before approving a verified dataset.";
          return prev;
        }

        const comparison = compareAssessmentRuns(runA, runB);
        const resolutions = prev.pendingDiscrepancyResolutions[assessmentId] ?? {};
        const unresolved = comparison.discrepancies.filter(
          (d) => d.needsManualReview && !resolutions[d.metricKey]
        );

        if (unresolved.length > 0) {
          err = `Resolve all ${unresolved.length} discrepancy item(s) before approving. Disagreements are never auto-averaged.`;
          return prev;
        }

        const newMeasurements: Measurement[] = comparison.discrepancies.map((d) => {
          const cat = prev.categories.find((c) => c.slug === d.categorySlug) ?? prev.categories[0];
          const bm = prev.benchmarks.find((b) => b.metricKey === d.metricKey && b.isActive);
          const snapA = runA.metricsSnapshot.find((m) => m.metricKey === d.metricKey);
          const snapB = runB.metricsSnapshot.find((m) => m.metricKey === d.metricKey);
          const refSnap = snapA ?? snapB;
          const res = resolutions[d.metricKey];

          const numericValue = res ? res.resolvedValue : d.runAValue;
          const numerator = res ? res.resolvedNumerator : d.runANumerator;
          const denominator = res ? res.resolvedDenominator : d.runADenominator;
          const isDescriptiveOnly = Boolean(refSnap?.isDescriptiveOnly);

          return {
            id: makeId("m"),
            assessmentId,
            sourceRunId: res?.selectedSource === "B" ? runB.id : runA.id,
            sourceRunLabel: res?.selectedSource === "manual_override" ? "manual_override" : "verified",
            categoryId: cat.id,
            categorySlug: d.categorySlug,
            metricKey: d.metricKey,
            metricName: d.metricName,
            numericValue,
            unit: d.unit,
            numerator,
            denominator,
            verificationStatus:
              numericValue === null
                ? "not_assessed"
                : isDescriptiveOnly
                ? "descriptive_only"
                : "verified",
            confidence: refSnap?.confidence ?? null,
            limitations: refSnap?.limitations ?? null,
            benchmarkId: bm?.id ?? null,
            benchmarkVersion: bm?.version ?? null,
            isDescriptiveOnly,
            isPrimary: Boolean(refSnap?.isPrimary),
            notes: res ? `Resolved via ${res.selectedSource}: ${res.reason}` : "Run A & Run B agreed.",
            createdAt: new Date().toISOString(),
          };
        });

        const remainingMeasurements = prev.measurements.filter(
          (m) => m.assessmentId !== assessmentId
        );

        return {
          ...prev,
          assessments: prev.assessments.map((a) =>
            a.id === assessmentId
              ? {
                  ...a,
                  status: "verified" as const,
                  approvedAt: new Date().toISOString(),
                  approvedBy: reviewerName || "Local Reviewer",
                }
              : a
          ),
          measurements: [...newMeasurements, ...remainingMeasurements],
          auditLogs: appendAudit(
            prev.auditLogs,
            "assessment",
            assessmentId,
            "approve_verified_dataset",
            `Approved by ${reviewerName || "Local Reviewer"} with ${newMeasurements.length} verified measurement records.`
          ),
        };
      });

      if (err) return { ok: false, error: err };
      return { ok: true, id: assessmentId };
    },
    []
  );

  const deleteAssessment = useCallback((assessmentId: string) => {
    setState((prev) => ({
      ...prev,
      assessments: prev.assessments.filter((a) => a.id !== assessmentId),
      assessmentRuns: prev.assessmentRuns.filter((r) => r.assessmentId !== assessmentId),
      measurements: prev.measurements.filter((m) => m.assessmentId !== assessmentId),
      auditLogs: appendAudit(
        prev.auditLogs,
        "assessment",
        assessmentId,
        "delete_assessment",
        "Removed assessment and linked runs/measurements."
      ),
    }));
  }, []);

  const createIssue = useCallback(
    (
      input: Omit<
        Issue,
        | "id"
        | "issueCode"
        | "categoryId"
        | "linkedRecommendationIds"
        | "evidenceReferences"
        | "firstDetectedDate"
        | "lastDetectedDate"
        | "isDemo"
        | "level"
      >
    ): ActionResult => {
      const id = makeId("iss");
      setState((prev) => {
        const cat = prev.categories.find((c) => c.slug === input.categorySlug) ?? prev.categories[0];
        const codeNum = prev.issues.length + 1;
        const today = todayIso();
        const newIssue: Issue = {
          ...input,
          level: deriveIssueLevel(input),
          id,
          issueCode: `ISS-${String(codeNum).padStart(3, "0")}`,
          categoryId: cat.id,
          firstDetectedDate: today,
          lastDetectedDate: today,
          evidenceReferences: [],
          linkedRecommendationIds: [],
          isDemo: false,
        };
        const firstExample: IssueExample = {
          id: makeId("ex"),
          issueId: id,
          assessmentId: input.linkedAssessmentId ?? null,
          originalSentence: input.originalExample,
          correctedSentence: input.correctedExample,
          ruleExplanation: input.ruleExplanation,
          selfCorrected: false,
          detectedDate: today,
        };
        return {
          ...prev,
          issues: [newIssue, ...prev.issues],
          issueExamples: [firstExample, ...prev.issueExamples],
          auditLogs: appendAudit(
            prev.auditLogs,
            "issue",
            id,
            "create_issue",
            `Created grouped issue "${input.title}".`
          ),
        };
      });
      return { ok: true, id };
    },
    []
  );

  const updateIssue = useCallback(
    (
      issueId: string,
      patch: Partial<Pick<Issue, "status" | "priority" | "title" | "description" | "ruleExplanation">>
    ) => {
      setState((prev) => {
        const old = prev.issues.find((i) => i.id === issueId);
        return {
          ...prev,
          issues: prev.issues.map((i) => (i.id === issueId ? { ...i, ...patch } : i)),
          auditLogs: appendAudit(
            prev.auditLogs,
            "issue",
            issueId,
            "update_issue",
            `Updated issue fields: ${Object.keys(patch).join(", ")}`,
            old ? { status: old.status, priority: old.priority } : undefined,
            patch
          ),
        };
      });
    },
    []
  );

  const deleteIssue = useCallback((issueId: string) => {
    setState((prev) => ({
      ...prev,
      issues: prev.issues.filter((i) => i.id !== issueId),
      issueExamples: prev.issueExamples.filter((e) => e.issueId !== issueId),
      auditLogs: appendAudit(prev.auditLogs, "issue", issueId, "delete_issue"),
    }));
  }, []);

  const addIssueExample = useCallback((input: Omit<IssueExample, "id">) => {
    setState((prev) => {
      const example: IssueExample = { ...input, id: makeId("ex") };
      return {
        ...prev,
        issueExamples: [example, ...prev.issueExamples],
        issues: prev.issues.map((i) =>
          i.id === input.issueId
            ? {
                ...i,
                frequency: i.frequency + 1,
                lastDetectedDate:
                  input.detectedDate > i.lastDetectedDate ? input.detectedDate : i.lastDetectedDate,
              }
            : i
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          "issue_example",
          example.id,
          "add_example",
          `Grouped supporting example under issue ${input.issueId}.`
        ),
      };
    });
  }, []);

  const createVocabularyEntry = useCallback(
    (input: Omit<VocabularyEntry, "id" | "categoryId" | "dateAdded" | "isDemo">): ActionResult => {
      if (input.practiceStatus === "active" && !input.spontaneousUseVerified) {
        return {
          ok: false,
          error: "Expressions can only be marked Active after verified spontaneous use.",
        };
      }
      const id = makeId("voc");
      setState((prev) => {
        const cat = prev.categories.find((c) => c.slug === input.categorySlug) ?? prev.categories[2];
        const entry: VocabularyEntry = {
          ...input,
          id,
          categoryId: cat.id,
          dateAdded: todayIso(),
          isDemo: false,
        };
        return {
          ...prev,
          vocabularyEntries: [entry, ...prev.vocabularyEntries],
          auditLogs: appendAudit(
            prev.auditLogs,
            "vocabulary",
            id,
            "create_vocabulary",
            `Added "${input.expression}" to ${input.bankType} bank.`
          ),
        };
      });
      return { ok: true, id };
    },
    []
  );

  const updateVocabularyEntry = useCallback(
    (entryId: string, patch: Partial<VocabularyEntry>): ActionResult => {
      let err: string | undefined;
      setState((prev) => {
        const current = prev.vocabularyEntries.find((v) => v.id === entryId);
        if (!current) {
          err = "Vocabulary entry not found.";
          return prev;
        }
        const merged = { ...current, ...patch };
        if (merged.practiceStatus === "active" && !merged.spontaneousUseVerified) {
          err =
            "Cannot mark Active without verified spontaneous use. Record the date and context first.";
          return prev;
        }
        return {
          ...prev,
          vocabularyEntries: prev.vocabularyEntries.map((v) =>
            v.id === entryId ? merged : v
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            "vocabulary",
            entryId,
            "update_vocabulary",
            `Updated "${current.expression}" status/details.`,
            { status: current.practiceStatus },
            { status: merged.practiceStatus, spontaneousUseVerified: merged.spontaneousUseVerified }
          ),
        };
      });
      if (err) return { ok: false, error: err };
      return { ok: true, id: entryId };
    },
    []
  );

  const deleteVocabularyEntry = useCallback((entryId: string) => {
    setState((prev) => ({
      ...prev,
      vocabularyEntries: prev.vocabularyEntries.filter((v) => v.id !== entryId),
      auditLogs: appendAudit(prev.auditLogs, "vocabulary", entryId, "delete_vocabulary"),
    }));
  }, []);

  const updateRecommendationStatus = useCallback(
    (recId: string, status: RecommendationStatus): ActionResult => {
      let err: string | undefined;
      setState((prev) => {
        const activeCount = prev.recommendations.filter(
          (r) => r.status === "active_priority" && r.id !== recId
        ).length;
        if (status === "active_priority" && activeCount >= ACTIVE_PRIORITY_MAX) {
          err = `Active priorities are capped at ${ACTIVE_PRIORITY_MAX} (the plan says keep this to ${ACTIVE_PRIORITY_MIN} to ${ACTIVE_PRIORITY_MAX}). Demote an active priority first.`;
          return prev;
        }
        return {
          ...prev,
          recommendations: prev.recommendations.map((r) =>
            r.id === recId
              ? {
                  ...r,
                  status,
                  priorityRank:
                    status === "active_priority" ? activeCount + 1 : null,
                }
              : r
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            "recommendation",
            recId,
            `set_status_${status}`
          ),
        };
      });
      if (err) return { ok: false, error: err };
      return { ok: true, id: recId };
    },
    []
  );

  const createPracticeSession = useCallback(
    (input: Omit<PracticeSession, "id" | "isDemo">) => {
      setState((prev) => {
        const session: PracticeSession = {
          ...input,
          id: makeId("ps"),
          isDemo: false,
        };
        return {
          ...prev,
          practiceSessions: [session, ...prev.practiceSessions],
          auditLogs: appendAudit(
            prev.auditLogs,
            "practice_session",
            session.id,
            "log_practice_session",
            `Logged ${session.durationMinutes} min practice session.`
          ),
        };
      });
    },
    []
  );

  const deletePracticeSession = useCallback((sessionId: string) => {
    setState((prev) => ({
      ...prev,
      practiceSessions: prev.practiceSessions.filter((p) => p.id !== sessionId),
    }));
  }, []);

  const recordVerificationResult = useCallback(
    (input: Omit<VerificationResult, "id">) => {
      setState((prev) => {
        const result: VerificationResult = { ...input, id: makeId("ver") };
        const recStatus: RecommendationStatus | undefined =
          input.outcome === "passed" ? "verified_pass" : "verified_needs_more";
        const issueStatus: IssueStatus | undefined =
          input.outcome === "passed"
            ? "resolved"
            : input.outcome === "improved_not_passed"
            ? "improving"
            : undefined;
        return {
          ...prev,
          verificationResults: [result, ...prev.verificationResults],
          recommendations: prev.recommendations.map((r) =>
            r.id === input.recommendationId
              ? {
                  ...r,
                  result: `${input.outcome.replace(/_/g, " ")} (${input.verificationDate})`,
                  verificationDate: input.verificationDate,
                  status: recStatus ?? r.status,
                  priorityRank: input.outcome === "passed" ? null : r.priorityRank,
                }
              : r
          ),
          issues: prev.issues.map((i) =>
            i.id === input.issueId && issueStatus ? { ...i, status: issueStatus } : i
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            "verification_result",
            result.id,
            `record_${input.outcome}`,
            input.evidenceNote
          ),
        };
      });
    },
    []
  );

  const addBenchmarkVersion = useCallback(
    (
      input: Omit<
        Benchmark,
        "id" | "categoryId" | "dateIntroduced" | "isActive" | "isExploratory"
      >
    ): ActionResult => {
      let err: string | undefined;
      setState((prev) => {
        const dup = prev.benchmarks.find(
          (b) => b.metricKey === input.metricKey && b.version === input.version
        );
        if (dup) {
          err = `Benchmark version ${input.version} already exists for ${input.metricKey}. Increment the version number.`;
          return prev;
        }
        const cat = prev.categories.find((c) => c.slug === input.categorySlug) ?? prev.categories[0];
        const newBm: Benchmark = {
          ...input,
          id: makeId("bm"),
          categoryId: cat.id,
          dateIntroduced: todayIso(),
          isActive: true,
          isExploratory: false,
        };
        // Mark previous versions inactive WITHOUT touching historical measurements
        const updated = prev.benchmarks.map((b) =>
          b.metricKey === input.metricKey ? { ...b, isActive: false } : b
        );
        return {
          ...prev,
          benchmarks: [newBm, ...updated],
          auditLogs: appendAudit(
            prev.auditLogs,
            "benchmark",
            newBm.id,
            "add_benchmark_version",
            `Introduced ${input.metricKey} v${input.version} (${input.targetDisplay}): ${input.justification}`
          ),
        };
      });
      if (err) return { ok: false, error: err };
      return { ok: true };
    },
    []
  );

  const updateActivationTestItem = useCallback(
    (itemId: string, patch: Partial<ActivationTestItem>) => {
      setState((prev) => ({
        ...prev,
        activationTestItems: prev.activationTestItems.map((item) =>
          item.id === itemId ? { ...item, ...patch } : item
        ),
      }));
    },
    []
  );

  const addActivationTestItem = useCallback((input: Omit<ActivationTestItem, "id">) => {
    setState((prev) => ({
      ...prev,
      activationTestItems: [...prev.activationTestItems, { ...input, id: makeId("act") }],
    }));
  }, []);

  const addConcisenessSample = useCallback((input: Omit<ConcisenessSample, "id">) => {
    setState((prev) => ({
      ...prev,
      concisenessSamples: [{ ...input, id: makeId("con") }, ...prev.concisenessSamples],
    }));
  }, []);

  const updateConcisenessSample = useCallback(
    (sampleId: string, patch: Partial<ConcisenessSample>) => {
      setState((prev) => ({
        ...prev,
        concisenessSamples: prev.concisenessSamples.map((s) =>
          s.id === sampleId ? { ...s, ...patch } : s
        ),
      }));
    },
    []
  );

  const resetToDemoData = useCallback(() => {
    setState(INITIAL_DEMO_STATE);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEMO_STATE));
    } catch {
      // Ignore.
    }
  }, []);

  // Expose unused type guard helpers cleanly
  void (undefined as unknown as IssuePriority);

  return (
    <DashboardContext.Provider
      value={{
        state,
        isHydrated,
        isSupabaseEnabled,
        activeBenchmarkForMetric,
        categoryBySlug,
        importAssessmentRun,
        saveDiscrepancyResolution,
        approveAssessment,
        deleteAssessment,
        createIssue,
        updateIssue,
        deleteIssue,
        addIssueExample,
        createVocabularyEntry,
        updateVocabularyEntry,
        deleteVocabularyEntry,
        updateRecommendationStatus,
        createPracticeSession,
        deletePracticeSession,
        recordVerificationResult,
        addBenchmarkVersion,
        updateActivationTestItem,
        addActivationTestItem,
        addConcisenessSample,
        updateConcisenessSample,
        resetToDemoData,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return ctx;
}
