import { z } from "zod";

export const CategorySlugSchema = z.enum([
  "grammar-control",
  "sentence-construction",
  "vocabulary-activation",
  "vocabulary-precision",
  "linking-flexibility",
  "fluency",
  "conciseness",
]);

export const RunLabelSchema = z.enum(["A", "B"]);

export const VerificationStatusSchema = z.enum([
  "pending",
  "disputed",
  "verified",
  "not_assessed",
  "descriptive_only",
]);

export const IssuePrioritySchema = z.enum(["high", "medium", "low"]);
export const IssueStatusSchema = z.enum(["open", "practising", "improving", "resolved"]);
export const VocabularyBankTypeSchema = z.enum(["activation", "precision"]);
export const VocabularyStatusSchema = z.enum(["new", "learning", "practising", "active"]);

export const InstinctMeasurementSchema = z.object({
  categorySlug: CategorySlugSchema,
  metricKey: z.string().min(1),
  metricName: z.string().min(1),
  numericValue: z.number().finite().nullable(),
  unit: z.string().min(1),
  numerator: z.number().finite().nullable().optional(),
  denominator: z.number().finite().positive().nullable().optional(),
  verificationStatus: VerificationStatusSchema.optional().default("pending"),
  isDescriptiveOnly: z.boolean().optional().default(false),
  isPrimary: z.boolean().optional().default(false),
  confidence: z.enum(["high", "medium", "low"]).nullable().optional(),
  limitations: z.string().nullable().optional(),
  notes: z.string().optional(),
});

export const InstinctClassificationSchema = z.object({
  itemKey: z.string().min(1),
  categorySlug: CategorySlugSchema,
  label: z.string().min(1),
  classification: z.string().min(1),
  example: z.string().optional(),
});

export const InstinctIssueCandidateSchema = z.object({
  categorySlug: CategorySlugSchema,
  subcategory: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(3),
  originalExample: z.string().min(1),
  correctedExample: z.string().min(1),
  benchmarkVersion: z.string().min(1).nullable().optional(),
  markedExample: z.string().min(1).nullable().optional(),
  ruleExplanation: z.string().optional(),
  frequency: z.number().int().min(1),
  priority: IssuePrioritySchema.default("medium"),
});

export const InstinctVocabularyCandidateSchema = z.object({
  bankType: VocabularyBankTypeSchema,
  expression: z.string().min(1),
  meaning: z.string().min(1),
  arabicTranslation: z.string().optional(),
  example: z.string().min(1),
  context: z.string().min(1),
  originalExpression: z.string().optional(),
  categorySlug: CategorySlugSchema,
});

export const InstinctImportPayloadSchema = z.object({
  contractVersion: z.literal("1.0.0"),
  source: z.enum(["instinct", "n8n", "manual", "csv"]),
  isDemo: z.boolean().optional().default(false),
  targetAssessmentId: z.string().optional(),
  assessment: z.object({
    name: z.string().min(2),
    assessmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    datasetDescription: z.string().min(3),
    sourceRecordings: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          durationSeconds: z.number().min(0),
          recordedAt: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    transcripts: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          wordCount: z.number().int().min(0),
          notes: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    totalWordCount: z.number().int().min(0),
    recordingDurationSeconds: z.number().min(0),
    actualSpeakingSeconds: z.number().min(0),
    assessmentVersion: z.string().min(1).default("1.0.0"),
    taskContext: z
      .object({
        topics: z.array(z.string()).optional(),
        difficulty: z.string().optional(),
        register: z.string().optional(),
        sentenceComplexityNote: z.string().optional(),
      })
      .optional()
      .default({}),
  }),
  run: z.object({
    runLabel: RunLabelSchema,
    analyzerName: z.string().min(1),
    analyzerVersion: z.string().min(1).default("1.0.0"),
    notes: z.string().optional(),
  }),
  measurements: z.array(InstinctMeasurementSchema).min(1, "At least one measurement is required"),
  classifications: z.array(InstinctClassificationSchema).optional().default([]),
  issues: z.array(InstinctIssueCandidateSchema).optional().default([]),
  vocabularyCandidates: z.array(InstinctVocabularyCandidateSchema).optional().default([]),
});

export type InstinctImportPayload = z.infer<typeof InstinctImportPayloadSchema>;

export const CreateIssueSchema = z.object({
  categorySlug: CategorySlugSchema,
  subcategory: z.string().min(1, "Subcategory is required"),
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(5, "Description is required"),
  originalExample: z.string().min(2, "Original example is required"),
  correctedExample: z.string().min(2, "Corrected example is required"),
  benchmarkVersion: z.string().min(1).nullable().optional(),
  markedExample: z.string().min(1).nullable().optional(),
  ruleExplanation: z.string().optional(),
  frequency: z.number().int().min(1).default(1),
  priority: IssuePrioritySchema,
  severityScore: z.number().int().min(1).max(5).default(3),
  persistenceScore: z.number().int().min(1).max(5).default(3),
  communicationImpactScore: z.number().int().min(1).max(5).default(3),
  professionalRelevanceScore: z.number().int().min(1).max(5).default(3),
  easeOfImprovementScore: z.number().int().min(1).max(5).default(3),
  linkedAssessmentId: z.string().optional(),
});

export const VocabularyEntrySchema = z
  .object({
    bankType: VocabularyBankTypeSchema,
    expression: z.string().min(1, "Expression is required"),
    meaning: z.string().min(2, "Meaning is required"),
    arabicTranslation: z.string().optional(),
    example: z.string().min(2, "Example sentence is required"),
    context: z.string().min(2, "Context is required"),
    originalExpression: z.string().optional(),
    categorySlug: CategorySlugSchema,
    sourceIssueId: z.string().optional().nullable(),
    practiceStatus: VocabularyStatusSchema.default("new"),
    issueReason: z
      .enum([
        "lack_of_knowledge",
        "retrieval_difficulty",
        "incorrect_choice",
        "unnatural_collocation",
      ])
      .optional(),
    spontaneousUseVerified: z.boolean().default(false),
    spontaneousUseDate: z.string().optional(),
    spontaneousUseContext: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.practiceStatus === "active" && !data.spontaneousUseVerified) {
      ctx.addIssue({
        code: "custom",
        path: ["spontaneousUseVerified"],
        message:
          "An expression can only be marked Active after verified spontaneous use, not simple recognition.",
      });
    }
    if (
      data.practiceStatus === "active" &&
      (!data.spontaneousUseContext || data.spontaneousUseContext.trim().length < 5)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["spontaneousUseContext"],
        message: "Provide a brief context describing where you used this expression spontaneously.",
      });
    }
  });

export const CreateBenchmarkVersionSchema = z.object({
  categorySlug: CategorySlugSchema,
  benchmarkName: z.string().min(3),
  metricKey: z.string().min(2),
  metricLabel: z.string().min(2),
  targetValue: z.number().finite(),
  targetDisplay: z.string().min(1),
  unit: z.string().min(1),
  direction: z.enum(["higher", "lower"]),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, "Use semantic versioning (e.g., 1.1.0)"),
  justification: z.string().min(10, "Provide justification for this benchmark version"),
  status: z.enum(["provisional", "validated"]).default("provisional"),
});

export const CreatePracticeSessionSchema = z.object({
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recommendationId: z.string().min(1),
  durationMinutes: z.number().int().min(1).max(120).default(20),
  reviewCompleted: z.boolean().default(false),
  targetedExerciseCompleted: z.boolean().default(false),
  spontaneousSpeakingCompleted: z.boolean().default(false),
  verificationCompleted: z.boolean().default(false),
  notes: z.string().optional(),
  selfRating: z.number().int().min(1).max(5).optional(),
});
