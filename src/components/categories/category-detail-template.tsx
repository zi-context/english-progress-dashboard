"use client";

import Link from "next/link";
import { ArrowLeft, Calendar, CheckCircle2, Info } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert } from "@/components/ui/alert";
import { DemoDataBanner } from "@/components/shared/demo-data-banner";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ConfidenceBadge,
  EvaluationBadge,
  IssuePriorityBadge,
  IssueStatusBadge,
  PriorityLevelBadge,
} from "@/components/shared/status-badge";
import {
  CorrectedExampleText,
  MarkedExampleText,
} from "@/components/shared/marked-example";
import { GrammarPanel } from "@/components/categories/panels/grammar-panel";
import { SentenceConstructionPanel } from "@/components/categories/panels/sentence-construction-panel";
import { VocabularyActivationPanel } from "@/components/categories/panels/vocabulary-activation-panel";
import { VocabularyPrecisionPanel } from "@/components/categories/panels/vocabulary-precision-panel";
import { LinkingFlexibilityPanel } from "@/components/categories/panels/linking-flexibility-panel";
import { FluencyPanel } from "@/components/categories/panels/fluency-panel";
import { ConcisenessPanel } from "@/components/categories/panels/conciseness-panel";
import { evaluateBenchmark } from "@/lib/calculations/metrics";
import { useDashboard } from "@/lib/store/dashboard-store";
import { formatDate, formatRawFraction } from "@/lib/utils";
import type { CategorySlug } from "@/types/domain";

export function CategoryDetailTemplate({ slug }: { slug: CategorySlug }) {
  const { state, activeBenchmarkForMetric } = useDashboard();
  const category = state.categories.find((c) => c.slug === slug);

  if (!category) {
    return (
      <EmptyState
        title="Category not found"
        description="The requested assessment category does not exist."
        action={
          <Button asChild size="sm">
            <Link href="/categories">Back to categories</Link>
          </Button>
        }
      />
    );
  }

  const verifiedAssessments = [...state.assessments]
    .filter((a) => a.status === "verified" || a.status === "approved")
    .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));
  const latestAssessment = verifiedAssessments[0] ?? null;
  const latestId = latestAssessment?.id ?? "";

  const categoryMeasurements = state.measurements.filter(
    (m) => m.categorySlug === slug && (!latestId || m.assessmentId === latestId)
  );
  const allHistoricalMeasurements = state.measurements.filter(
    (m) => m.categorySlug === slug
  );
  const categoryIssues = state.issues.filter((i) => i.categorySlug === slug);
  const categoryExamples = state.issueExamples.filter((ex) =>
    categoryIssues.some((i) => i.id === ex.issueId)
  );
  const categoryRecs = state.recommendations.filter(
    (r) => r.categorySlug === slug
  );
  const categoryVerifications = state.verificationResults.filter((v) =>
    categoryRecs.some((r) => r.id === v.recommendationId)
  );
  const categoryBenchmarks = state.benchmarks.filter(
    (b) => b.categorySlug === slug && b.isActive
  );

  function renderCategoryPanel() {
    switch (slug) {
      case "grammar-control":
        return <GrammarPanel assessmentId={latestId} />;
      case "sentence-construction":
        return <SentenceConstructionPanel assessmentId={latestId} />;
      case "vocabulary-activation":
        return <VocabularyActivationPanel />;
      case "vocabulary-precision":
        return <VocabularyPrecisionPanel assessmentId={latestId} />;
      case "linking-flexibility":
        return <LinkingFlexibilityPanel assessmentId={latestId} />;
      case "fluency":
        return <FluencyPanel assessmentId={latestId} />;
      case "conciseness":
        return <ConcisenessPanel assessmentId={latestId} />;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/categories"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All categories
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            {category.name}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {category.description}
          </p>
        </div>
        {latestAssessment && (
          <Badge variant="outline" className="shrink-0">
            Latest dataset: {latestAssessment.name} ({formatDate(latestAssessment.assessmentDate)})
          </Badge>
        )}
      </div>

      <DemoDataBanner compact />

      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="measurements">Measurements</TabsTrigger>
          <TabsTrigger value="issues">Issues ({categoryIssues.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="recommendations">
            Recommendations ({categoryRecs.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Summary */}
        <TabsContent value="summary" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">What this category measures</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <p>{category.whatItMeasures}</p>
                {category.exclusionsNote && (
                  <Alert variant="neutral" className="text-xs">
                    <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-400" />
                    <span>
                      <strong>Scope boundary:</strong> {category.exclusionsNote}
                    </span>
                  </Alert>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Provisional B2 Targets</CardTitle>
                <CardDescription className="text-xs">
                  Operational checkpoints — not official CEFR thresholds.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {categoryBenchmarks.length === 0 ? (
                  <p className="text-slate-400">
                    No numeric pass/fail target is set. Evaluated using descriptive indicators and behavioral B2 descriptors.
                  </p>
                ) : (
                  categoryBenchmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="rounded-md border border-slate-800 bg-[#0d1118] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-100">{bm.metricLabel}</span>
                        <Badge variant="outline">{bm.targetDisplay}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        v{bm.version} · {bm.status}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categoryMeasurements.map((m) => {
              const bm = activeBenchmarkForMetric(m.metricKey);
              const ev = evaluateBenchmark(m, bm);
              const raw = formatRawFraction(m.numerator, m.denominator);
              return (
                <Card key={m.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardDescription className="text-xs font-medium text-slate-300">
                        {m.metricName}
                      </CardDescription>
                      <EvaluationBadge status={ev.status} label={ev.label} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-1">
                    <div className="text-2xl font-semibold text-slate-50 tabular-nums">
                      {m.numericValue !== null ? `${m.numericValue} ` : "Not assessed"}
                      {m.numericValue !== null && (
                        <span className="text-xs font-normal text-slate-400">{m.unit}</span>
                      )}
                    </div>
                    {raw && (
                      <p className="text-xs text-slate-400 tabular-nums">
                        Raw numerator / denominator: {raw}
                      </p>
                    )}
                    {bm && (
                      <p className="text-xs text-slate-400">
                        Provisional target: {bm.targetDisplay}
                      </p>
                    )}
                    {m.notes && (
                      <p className="text-xs text-slate-400 pt-1">{m.notes}</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* Tab 2: Measurements */}
        <TabsContent value="measurements" className="space-y-4">
          {renderCategoryPanel()}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Raw Persisted Measurement Rows</CardTitle>
              <CardDescription>
                Original numerators, denominators, units, benchmark versions, confidence, limitations, and verification status preserved verbatim.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {categoryMeasurements.length === 0 ? (
                <div className="p-6 text-sm text-slate-400">
                  No measurements stored for this category yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead className="text-right">Numerator</TableHead>
                      <TableHead className="text-right">Denominator</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Benchmark Ver.</TableHead>
                      <TableHead>Confidence</TableHead>
                      <TableHead>Limitations</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryMeasurements.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium text-slate-100">{m.metricName}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.numericValue ?? "Not assessed"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.numerator ?? "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.denominator ?? "—"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-400">{m.unit}</TableCell>
                        <TableCell className="text-xs">{m.benchmarkVersion ?? "—"}</TableCell>
                        <TableCell>
                          <ConfidenceBadge confidence={m.confidence} />
                        </TableCell>
                        <TableCell className="max-w-[220px] text-xs text-slate-400">
                          {m.limitations ? (
                            m.limitations
                          ) : (
                            <span className="text-slate-500">not recorded</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral">{m.verificationStatus.replace(/_/g, " ")}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Issues */}
        <TabsContent value="issues" className="space-y-4">
          {categoryIssues.length === 0 ? (
            <EmptyState
              title="No issues recorded in this category"
              description="Issues will appear here once verified assessments identify recurring patterns or you log one manually."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href="/issues">Go to Issues database</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {categoryIssues.map((issue) => {
                const examples = categoryExamples.filter((e) => e.issueId === issue.id);
                return (
                  <Card key={issue.id}>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-base">
                          <span className="font-mono text-xs text-slate-400 mr-2">
                            {issue.issueCode}
                          </span>
                          {issue.title}
                        </CardTitle>
                        <div className="flex flex-wrap gap-1.5">
                          <IssuePriorityBadge priority={issue.priority} />
                          <PriorityLevelBadge level={issue.level} />
                          <IssueStatusBadge status={issue.status} />
                        </div>
                      </div>
                      <CardDescription>{issue.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="rounded-md border border-slate-800 bg-[#0d1118] p-3">
                        <div className="text-red-400">
                          <strong className="text-red-300">Original:</strong>{" "}
                          <span className="line-through">
                            <MarkedExampleText text={issue.markedExample ?? issue.originalExample} />
                          </span>
                        </div>
                        <div className="mt-1 text-slate-300">
                          <strong className="text-emerald-300">Corrected:</strong>{" "}
                          <CorrectedExampleText
                            original={issue.originalExample}
                            corrected={issue.correctedExample}
                          />
                        </div>
                        {issue.ruleExplanation && (
                          <div className="text-slate-400 mt-1">
                            <strong className="text-slate-200">Explanation:</strong> {issue.ruleExplanation}
                          </div>
                        )}
                      </div>
                      {examples.length > 0 && (
                        <p className="text-slate-400">
                          {examples.length} grouped supporting example(s) · Frequency: {issue.frequency}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Tab 4: History */}
        <TabsContent value="history" className="space-y-4">
          {verifiedAssessments.length < 2 ? (
            <EmptyState
              title="Single verified baseline — no trend chart fabricated"
              description="Historical trend lines appear automatically once two or more verified assessments exist. Below are all persisted records for this category."
            />
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Persisted Measurement History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assessment</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Metric</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="text-right">Raw</TableHead>
                    <TableHead>Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allHistoricalMeasurements.map((m) => {
                    const assess = state.assessments.find((a) => a.id === m.assessmentId);
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium text-slate-100">
                          {assess?.name ?? m.assessmentId}
                          {assess?.isDemo && (
                            <Badge variant="neutral" className="ml-2">Example</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {formatDate(assess?.assessmentDate)}
                        </TableCell>
                        <TableCell className="text-xs">{m.metricName}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.numericValue !== null ? `${m.numericValue} ${m.unit}` : "Not assessed"}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatRawFraction(m.numerator, m.denominator) ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{m.sourceRunLabel}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Practice Verification History</CardTitle>
            </CardHeader>
            <CardContent>
              {categoryVerifications.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No reassessment verification outcomes recorded for this category yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {categoryVerifications.map((v) => (
                    <div key={v.id} className="flex items-start justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1118] p-3 text-xs">
                      <div>
                        <span className="font-semibold text-slate-100">
                          {v.outcome.replace(/_/g, " ")}
                        </span>
                        <p className="text-slate-400 mt-0.5">{v.evidenceNote}</p>
                      </div>
                      <span className="text-slate-500 whitespace-nowrap">
                        {formatDate(v.verificationDate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 5: Recommendations */}
        <TabsContent value="recommendations" className="space-y-4">
          {categoryRecs.length === 0 ? (
            <EmptyState
              title="No recommendations linked to this category"
              description="Recommendations are linked strictly to verified issues. Add an issue or complete an assessment first."
            />
          ) : (
            categoryRecs.map((rec) => (
              <Card key={rec.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">{rec.title}</CardTitle>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PriorityLevelBadge level={rec.level} />
                      <Badge variant={rec.status === "active_priority" ? "info" : "neutral"}>
                        {rec.status === "active_priority"
                          ? `Active priority #${rec.priorityRank}`
                          : rec.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </div>
                  <CardDescription>{rec.identifiedProblem}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2 text-xs text-slate-300">
                  <div>
                    <p className="font-semibold text-slate-100">Evidence</p>
                    <p className="mt-0.5">{rec.evidence}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-100">Explanation</p>
                    <p className="mt-0.5">{rec.explanation}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-100">Targeted Exercise</p>
                    <p className="mt-0.5">{rec.targetedExercise}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-100">Speaking Exercise</p>
                    <p className="mt-0.5">{rec.speakingExercise}</p>
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center gap-4 border-t border-slate-800/80 pt-2.5 text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <strong className="text-slate-200">Success criteria:</strong> {rec.successCriteria}
                    </span>
                    {rec.verificationDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Verify: {formatDate(rec.verificationDate)}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
