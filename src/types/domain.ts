export type CategorySlug =
  | "grammar-control"
  | "sentence-construction"
  | "vocabulary-activation"
  | "vocabulary-precision"
  | "linking-flexibility"
  | "fluency"
  | "conciseness";

export type BenchmarkDirection = "higher" | "lower";
export type BenchmarkStatus = "provisional" | "validated";
export type AssessmentStatus =
  | "draft"
  | "awaiting_run_b"
  | "discrepancy_review"
  | "approved"
  | "verified"
  | "archived";
export type RunLabel = "A" | "B";
export type SourceRunLabel = "A" | "B" | "verified" | "manual_override";
export type MeasurementVerificationStatus =
  | "pending"
  | "disputed"
  | "verified"
  | "not_assessed"
  | "descriptive_only";
export type IssuePriority = "high" | "medium" | "low";
export type MeasurementConfidence = "high" | "medium" | "low";
export type PriorityLevel = "P1" | "P2" | "P3";
export type IssueStatus = "open" | "practising" | "improving" | "resolved";
export type VocabularyBankType = "activation" | "precision";
export type VocabularyStatus = "new" | "learning" | "practising" | "active";
export type RecommendationStatus =
  | "active_priority"
  | "queued"
  | "verified_pass"
  | "verified_needs_more"
  | "archived";
export type EvaluationStatus =
  | "serious_problem"
  | "needs_attention"
  | "verified_improvement"
  | "meets_target"
  | "informational"
  | "not_assessed"
  | "descriptive";

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  shortName: string;
  description: string;
  whatItMeasures: string;
  exclusionsNote?: string;
  displayOrder: number;
}

export interface Benchmark {
  id: string;
  categoryId: string;
  categorySlug: CategorySlug;
  benchmarkName: string;
  metricKey: string;
  metricLabel: string;
  targetValue: number;
  targetDisplay: string;
  unit: string;
  direction: BenchmarkDirection;
  version: string;
  dateIntroduced: string;
  justification: string;
  status: BenchmarkStatus;
  isActive: boolean;
  isExploratory: boolean;
}

export interface SourceRecording {
  id: string;
  label: string;
  durationSeconds: number;
  recordedAt?: string;
}

export interface TranscriptRef {
  id: string;
  label: string;
  wordCount: number;
  notes?: string;
}

export interface TaskContext {
  topics?: string[];
  difficulty?: string;
  register?: string;
  sentenceComplexityNote?: string;
}

export interface Assessment {
  id: string;
  name: string;
  assessmentDate: string;
  datasetDescription: string;
  sourceRecordings: SourceRecording[];
  transcripts: TranscriptRef[];
  totalWordCount: number;
  recordingDurationSeconds: number;
  actualSpeakingSeconds: number;
  assessmentVersion: string;
  status: AssessmentStatus;
  taskContext: TaskContext;
  isDemo: boolean;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
}

export interface RunMetricSnapshot {
  categorySlug: CategorySlug;
  metricKey: string;
  metricName: string;
  numericValue: number | null;
  unit: string;
  numerator?: number | null;
  denominator?: number | null;
  isDescriptiveOnly?: boolean;
  isPrimary?: boolean;
  confidence?: MeasurementConfidence | null;
  limitations?: string | null;
  notes?: string;
}

export interface RunClassificationSnapshot {
  itemKey: string;
  categorySlug: CategorySlug;
  label: string;
  classification: string;
  example?: string;
}

export interface AssessmentRun {
  id: string;
  assessmentId: string;
  runLabel: RunLabel;
  analyzerName: string;
  analyzerVersion: string;
  submittedAt: string;
  rawPayload: Record<string, unknown>;
  metricsSnapshot: RunMetricSnapshot[];
  classificationsSnapshot: RunClassificationSnapshot[];
  notes?: string;
  isImmutable: boolean;
}

export interface Measurement {
  id: string;
  assessmentId: string;
  sourceRunId?: string | null;
  sourceRunLabel: SourceRunLabel;
  categoryId: string;
  categorySlug: CategorySlug;
  metricKey: string;
  metricName: string;
  numericValue: number | null;
  unit: string;
  numerator: number | null;
  denominator: number | null;
  verificationStatus: MeasurementVerificationStatus;
  /** How much the measurement can be trusted (assessment plan: every measurement carries confidence). */
  confidence?: MeasurementConfidence | null;
  /** Known weaknesses of the measurement method or data (assessment plan: every measurement carries limitations). */
  limitations?: string | null;
  benchmarkId?: string | null;
  benchmarkVersion?: string | null;
  isDescriptiveOnly: boolean;
  isPrimary: boolean;
  notes?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface IssueExample {
  id: string;
  issueId: string;
  assessmentId?: string | null;
  originalSentence: string;
  correctedSentence: string;
  context?: string;
  ruleExplanation?: string;
  selfCorrected: boolean;
  detectedDate: string;
  sourceTimestamp?: string;
  evidenceRef?: string;
}

export interface Issue {
  id: string;
  issueCode: string;
  categoryId: string;
  categorySlug: CategorySlug;
  subcategory: string;
  title: string;
  description: string;
  originalExample: string;
  correctedExample: string;
  /** Versioned benchmark the issue was measured against, when recorded. */
  benchmarkVersion?: string | null;
  /** The original sentence with the differing words wrapped in **double asterisks**. */
  markedExample?: string | null;
  ruleExplanation?: string;
  frequency: number;
  errorRate?: number | null;
  errorRateUnit?: string;
  firstDetectedDate: string;
  lastDetectedDate: string;
  priority: IssuePriority;
  /** P1/P2/P3 band derived from the weighted priority score (>=70 P1, >=45 P2, otherwise P3). */
  level: PriorityLevel;
  severityScore: number; // 1-5
  persistenceScore: number; // 1-5
  communicationImpactScore: number; // 1-5
  professionalRelevanceScore: number; // 1-5
  easeOfImprovementScore: number; // 1-5
  status: IssueStatus;
  linkedAssessmentId?: string | null;
  evidenceReferences: string[];
  linkedRecommendationIds: string[];
  isDemo: boolean;
}

export interface VocabularyEntry {
  id: string;
  bankType: VocabularyBankType;
  expression: string;
  meaning: string;
  arabicTranslation?: string;
  example: string;
  context: string;
  originalExpression?: string;
  categoryId: string;
  categorySlug: CategorySlug;
  sourceIssueId?: string | null;
  dateAdded: string;
  practiceStatus: VocabularyStatus;
  issueReason?:
    | "lack_of_knowledge"
    | "retrieval_difficulty"
    | "incorrect_choice"
    | "unnatural_collocation";
  spontaneousUseVerified: boolean;
  spontaneousUseDate?: string;
  spontaneousUseContext?: string;
  isDemo: boolean;
}

export interface Recommendation {
  id: string;
  issueId: string;
  categoryId: string;
  categorySlug: CategorySlug;
  title: string;
  identifiedProblem: string;
  evidence: string;
  explanation: string;
  targetedExercise: string;
  speakingExercise: string;
  successCriteria: string;
  verificationDate?: string;
  result?: string;
  status: RecommendationStatus;
  /** P1/P2/P3 band derived from the weighted recommendation score (>=70 P1, >=45 P2, otherwise P3). */
  level: PriorityLevel;
  priorityRank?: number | null;
  estimatedMinutesPerDay: number;
  frequencyScore: number;
  severityScore: number;
  persistenceScore: number;
  communicationImpactScore: number;
  professionalRelevanceScore: number;
  easeOfImprovementScore: number;
  isDemo: boolean;
}

export interface PracticeSession {
  id: string;
  sessionDate: string;
  recommendationId: string;
  durationMinutes: number;
  reviewCompleted: boolean;
  targetedExerciseCompleted: boolean;
  spontaneousSpeakingCompleted: boolean;
  verificationCompleted: boolean;
  notes?: string;
  selfRating?: number;
  isDemo: boolean;
}

export interface VerificationResult {
  id: string;
  recommendationId: string;
  issueId: string;
  assessmentId?: string | null;
  verificationDate: string;
  outcome: "passed" | "improved_not_passed" | "no_change" | "regressed";
  observedNumerator?: number | null;
  observedDenominator?: number | null;
  observedValue?: number | null;
  unit?: string;
  evidenceNote: string;
  nextAction?: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  entityType: string;
  entityId: string;
  action: string;
  reason?: string;
  previousValue?: unknown;
  newValue?: unknown;
  createdAt: string;
}

// Category-specific structured payloads
export type GrammarSubtypeKey =
  | "articles"
  | "prepositions"
  | "tense"
  | "verb_forms"
  | "subject_verb_agreement"
  | "pronouns"
  | "modals"
  | "plurals"
  | "word_order"
  | "other";

export interface GrammarSubtypeBreakdown {
  subtype: GrammarSubtypeKey;
  label: string;
  count: number;
  selfCorrectedCount: number;
  ratePer100Words: number;
  exampleOriginal: string;
  exampleCorrected: string;
  rule: string;
}

export interface SentenceConstructionDetails {
  sentenceTypes: { simple: number; compound: number; complex: number };
  clauses: {
    relativeClauses: number;
    conditionalClauses: number;
    passiveConstructions: number;
  };
  openingsVarietyNote: string;
  clauseCombinationsNote: string;
  structuralBreakdown: Array<{ label: string; count: number; example: string }>;
}

export interface ActivationTestItem {
  id: string;
  situationPrompt: string;
  context: string;
  intendedMeaning: string;
  actualExpression?: string;
  betterExpression?: string;
  result: "pending" | "retrieved" | "delayed" | "blocking_gap";
  cause?: "lack_of_knowledge" | "retrieval_difficulty" | "none";
}

export type LinkingRelationshipType =
  | "addition"
  | "contrast"
  | "cause"
  | "consequence"
  | "condition"
  | "explanation"
  | "concession";

export interface LinkingRelationshipEntry {
  type: LinkingRelationshipType;
  label: string;
  expressionsUsed: string[];
  alternativeExpressions: string[];
  frequency: number;
  opportunities: number;
  correctnessPct: number | null;
  overuseFlag: boolean;
  note: string;
}

export interface FluencyDetails {
  recordingDurationSeconds: number;
  actualSpeakingSeconds: number;
  totalWords: number;
  longPauseCount: number; // >= 2s within a turn
  totalPauseDurationSeconds: number;
  fillerCount: number;
  selfCorrectionsCount: number;
  restartsCount: number;
  behavioralDescriptors: Array<{
    criterion: string;
    b2Descriptor: string;
    observedStatus: "emerging" | "partial" | "consistent" | "not_assessed";
    evidenceNote: string;
  }>;
}

export interface ConcisenessSample {
  id: string;
  topic: string;
  originalWords: number;
  ideaCount: number;
  reformulatedWords: number | null;
  meaningPreserved: boolean | null;
  originalExcerpt: string;
  shortenedExcerpt?: string;
  note: string;
}

export interface RunMetricDiscrepancy {
  metricKey: string;
  metricName: string;
  categorySlug: CategorySlug;
  unit: string;
  runAValue: number | null;
  runBValue: number | null;
  runANumerator: number | null;
  runADenominator: number | null;
  runBNumerator: number | null;
  runBDenominator: number | null;
  difference: number | null;
  countDifference: number | null;
  status: "match" | "metric_diff" | "missing_data";
  needsManualReview: boolean;
}

export interface RunClassificationDisagreement {
  itemKey: string;
  categorySlug: CategorySlug;
  label: string;
  runAClassification: string | null;
  runBClassification: string | null;
  example?: string;
}

export interface DiscrepancyResolution {
  metricKey: string;
  selectedSource: "A" | "B" | "manual_override";
  resolvedValue: number | null;
  resolvedNumerator: number | null;
  resolvedDenominator: number | null;
  reason: string;
}

export interface DashboardState {
  schemaVersion: string;
  isDemoMode: boolean;
  categories: Category[];
  benchmarks: Benchmark[];
  assessments: Assessment[];
  assessmentRuns: AssessmentRun[];
  measurements: Measurement[];
  issues: Issue[];
  issueExamples: IssueExample[];
  vocabularyEntries: VocabularyEntry[];
  recommendations: Recommendation[];
  practiceSessions: PracticeSession[];
  verificationResults: VerificationResult[];
  auditLogs: AuditLogEntry[];
  // Category-specific detailed stores
  grammarBreakdowns: Record<string, GrammarSubtypeBreakdown[]>;
  sentenceDetails: Record<string, SentenceConstructionDetails>;
  activationTestItems: ActivationTestItem[];
  linkingRelationships: Record<string, LinkingRelationshipEntry[]>;
  fluencyDetails: Record<string, FluencyDetails>;
  concisenessSamples: ConcisenessSample[];
  pendingDiscrepancyResolutions: Record<string, Record<string, DiscrepancyResolution>>;
}
