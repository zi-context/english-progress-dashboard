"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Target,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DemoDataBanner } from "@/components/shared/demo-data-banner";
import {
  EvaluationBadge,
  IssuePriorityBadge,
  IssueStatusBadge,
} from "@/components/shared/status-badge";
import { MetricTooltip } from "@/components/shared/metric-tooltip";
import {
  calculateIssuePriorityScore,
  evaluateBenchmark,
} from "@/lib/calculations/metrics";
import { useDashboard } from "@/lib/store/dashboard-store";
import { formatDate, formatRawFraction } from "@/lib/utils";
import type { CategorySlug, EvaluationStatus } from "@/types/domain";

function progressBarClass(status: EvaluationStatus): string {
  switch (status) {
    case "meets_target":
    case "verified_improvement":
      return "bg-emerald-500";
    case "needs_attention":
      return "bg-amber-500";
    case "serious_problem":
      return "bg-red-500";
    case "informational":
      return "bg-blue-500";
    default:
      return "bg-slate-500";
  }
}

export default function OverviewPage() {
  const { state, activeBenchmarkForMetric } = useDashboard();

  const verifiedAssessments = [...state.assessments]
    .filter((a) => a.status === "verified" || a.status === "approved")
    .sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate));

  const latestAssessment = verifiedAssessments[0] ?? null;
  const latestMeasurements = latestAssessment
    ? state.measurements.filter((m) => m.assessmentId === latestAssessment.id)
    : [];

  const openIssues = state.issues.filter((i) => i.status === "open");
  const practisingIssues = state.issues.filter(
    (i) => i.status === "practising" || i.status === "improving"
  );
  const resolvedIssues = state.issues.filter((i) => i.status === "resolved");

  // Top 3 priority issues ranked by frequency, severity, persistence, communication impact, professional relevance
  const topPriorityIssues = [...state.issues]
    .filter((i) => i.status !== "resolved")
    .sort(
      (a, b) =>
        calculateIssuePriorityScore(b) - calculateIssuePriorityScore(a)
    )
    .slice(0, 3);

  const activeFocusRec =
    [...state.recommendations]
      .filter((r) => r.status === "active_priority")
      .sort((a, b) => (a.priorityRank ?? 99) - (b.priorityRank ?? 99))[0] ?? null;

  // Build per-category overview metrics WITHOUT averaging across categories
  const primaryMetricBySlug: Record<CategorySlug, string> = {
    "grammar-control": "local_grammar_errors_per_100",
    "sentence-construction": "multi_clause_completion_pct",
    "vocabulary-activation": "vocab_activation_retrieval_pct",
    "vocabulary-precision": "incorrect_word_choices_per_100",
    "linking-flexibility": "linking_types_multi_form",
    fluency: "recording_rate_wpm",
    conciseness: "conciseness_reformulation_pct",
  };

  const tooltipBySlug: Record<CategorySlug, string> = {
    "grammar-control": "operational_benchmark",
    "sentence-construction": "multi_clause_completion",
    "vocabulary-activation": "vocabulary_activation",
    "vocabulary-precision": "vocabulary_precision",
    "linking-flexibility": "operational_benchmark",
    fluency: "recording_rate",
    conciseness: "and_chain_proxy",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Individual evidence-based view across seven independent proficiency categories. No combined average score is calculated.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/reports">Export report</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/practice">Open 20-min practice</Link>
          </Button>
        </div>
      </div>

      <DemoDataBanner />

      {/* Main indicators */}
      <section aria-label="Main proficiency indicators">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                CEFR Estimate
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-slate-100">
                {latestAssessment ? "Not formally rated" : "Not assessed"}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {latestAssessment
                  ? "Historical example data only — awaiting full live assessment"
                  : "No verified assessment yet"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                B2 Readiness
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-slate-100">
                {latestAssessment ? "In progress" : "Not assessed"}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {latestAssessment
                  ? "3 of 7 categories have unassessed primary targets"
                  : "Complete Run A & B first"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Latest Assessment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-slate-100 tabular-nums">
                {latestAssessment
                  ? formatDate(latestAssessment.assessmentDate)
                  : "Not assessed"}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {latestAssessment?.isDemo
                  ? "Example baseline dataset"
                  : latestAssessment
                  ? `${latestAssessment.totalWordCount.toLocaleString()} words`
                  : "—"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Verified Open Issues
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-red-400 tabular-nums">
                {openIssues.length}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Grouped recurring patterns
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Practising Issues
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-blue-400 tabular-nums">
                {practisingIssues.length}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Active or improving
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Resolved Issues
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-emerald-400 tabular-nums">
                {resolvedIssues.length}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Verified improvement
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 7 Category Overview */}
      <section aria-label="Seven assessment categories" className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-100">
              Seven Assessment Categories
            </h2>
            <MetricTooltip glossaryKey="benchmark_attainment" />
          </div>
          <p className="text-xs text-slate-400">
            Targets shown are operational/provisional B2 benchmarks — not official CEFR thresholds.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.categories.map((cat) => {
            const metricKey = primaryMetricBySlug[cat.slug];
            const measurement = latestMeasurements.find(
              (m) => m.metricKey === metricKey
            );
            const benchmark = activeBenchmarkForMetric(metricKey);
            const evalResult = evaluateBenchmark(measurement, benchmark);
            const rawFraction = formatRawFraction(
              measurement?.numerator,
              measurement?.denominator
            );

            // Secondary context line for categories with extra crucial metrics
            let secondaryLine: string | null = null;
            if (cat.slug === "sentence-construction") {
              const structErr = latestMeasurements.find(
                (m) => m.metricKey === "structural_errors_per_100"
              );
              const subord = latestMeasurements.find(
                (m) => m.metricKey === "subordination_pct"
              );
              secondaryLine = `Structural errors: ${structErr?.numericValue ?? "—"} / 100w (target <= 0.5) · Subordination: ${subord?.numericValue ?? "—"}% (exploratory)`;
            } else if (cat.slug === "vocabulary-precision") {
              const range = latestMeasurements.find(
                (m) => m.metricKey === "vocab_range_b2_plus_pct"
              );
              secondaryLine = `Vocabulary range: ${range?.numericValue ?? "—"}% B2+ lemmas (descriptive only, unscored)`;
            } else if (cat.slug === "linking-flexibility") {
              const covered = latestMeasurements.find(
                (m) => m.metricKey === "linking_types_covered"
              );
              secondaryLine = `Relationship coverage: ${covered?.numericValue ?? "—"}/7 (target >= 5/7) · 4 of 7 have only 1 form`;
            } else if (cat.slug === "fluency") {
              const art = latestMeasurements.find(
                (m) => m.metricKey === "articulation_rate_wpm"
              );
              const sp = latestMeasurements.find(
                (m) => m.metricKey === "speech_time_pct"
              );
              secondaryLine = `Articulation rate: ${art?.numericValue ?? "—"} WPM · Speech time: ${sp?.numericValue ?? "—"}%`;
            } else if (cat.slug === "conciseness") {
              const proxy = latestMeasurements.find(
                (m) => m.metricKey === "and_chain_proxy_pct"
              );
              secondaryLine = `And-chain proxy: ${proxy?.numericValue ?? "—"}% (descriptive only; manual review pending)`;
            }

            return (
              <Card key={cat.id} className="flex flex-col transition-colors hover:border-slate-700">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CardTitle className="text-[15px] leading-snug">
                        {cat.name}
                      </CardTitle>
                      <MetricTooltip glossaryKey={tooltipBySlug[cat.slug]} />
                    </div>
                    <EvaluationBadge
                      status={evalResult.status}
                      label={evalResult.label}
                    />
                  </div>
                  <CardDescription className="text-xs">
                    {measurement?.metricName ?? cat.shortName}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-1 space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      {measurement && measurement.numericValue !== null ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-semibold text-slate-50 tabular-nums">
                            {cat.slug === "linking-flexibility"
                              ? `${measurement.numericValue}/7`
                              : measurement.numericValue}
                          </span>
                          {cat.slug !== "linking-flexibility" && (
                            <span className="text-xs text-slate-400">
                              {measurement.unit}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-lg font-medium text-slate-400">
                          Not assessed
                        </span>
                      )}
                      {rawFraction && (
                        <p className="text-xs text-slate-400 tabular-nums">
                          Raw: {rawFraction}
                        </p>
                      )}
                    </div>

                    {benchmark && (
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wide text-slate-400">
                          Provisional B2
                        </p>
                        <p className="text-sm font-medium text-slate-200 tabular-nums">
                          {benchmark.targetDisplay}
                        </p>
                      </div>
                    )}
                  </div>

                  {evalResult.attainmentPct !== null ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>Progress toward provisional target</span>
                        <span className="tabular-nums font-medium text-slate-200">
                          {evalResult.attainmentPct}%
                        </span>
                      </div>
                      <Progress
                        value={evalResult.attainmentPct}
                        indicatorClassName={progressBarClass(evalResult.status)}
                      />
                    </div>
                  ) : (
                    <div className="rounded-md border border-slate-800 bg-[#0d1118] px-3 py-1.5 text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      {evalResult.status === "not_assessed"
                        ? "No benchmark progress shown until assessed."
                        : "Descriptive metric — evaluated qualitatively, no pass/fail bar."}
                    </div>
                  )}

                  {secondaryLine && (
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {secondaryLine}
                    </p>
                  )}

                  <p className="text-[11px] text-slate-500">
                    Trend:{" "}
                    {verifiedAssessments.length >= 2
                      ? `${verifiedAssessments.length} verified assessments available`
                      : "Single baseline only (no trend line fabricated)"}
                  </p>
                </CardContent>

                <CardFooter>
                  <span className="text-[11px] text-slate-500">
                    {latestAssessment?.isDemo ? "Historical example" : "Verified"}
                  </span>
                  <Link
                    href={`/categories/${cat.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
                  >
                    Open details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-column row: Priority Issues + Current Practice Focus */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Top Three Priority Issues</CardTitle>
              <CardDescription>
                Ranked by frequency, severity, persistence, communication impact, and professional relevance.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/issues">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-slate-800/80">
            {topPriorityIssues.length === 0 ? (
              <p className="py-4 text-sm text-slate-400">
                No open issues recorded. Import a verified assessment to populate priorities.
              </p>
            ) : (
              topPriorityIssues.map((issue, index) => (
                <div key={issue.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-700/80 bg-slate-800/80 text-xs font-semibold text-slate-200 tabular-nums">
                        {index + 1}
                      </span>
                      <Link
                        href={`/issues?issue=${issue.id}`}
                        className="text-sm font-semibold text-slate-100 hover:text-blue-400 hover:underline"
                      >
                        {issue.title}
                      </Link>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <IssuePriorityBadge priority={issue.priority} />
                      <IssueStatusBadge status={issue.status} />
                    </div>
                  </div>
                  <p className="mt-1.5 pl-8 text-xs text-slate-400">
                    {issue.description}
                  </p>
                  <div className="mt-2 pl-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>
                      Frequency: <strong className="text-slate-200 tabular-nums">{issue.frequency}</strong>
                    </span>
                    <span>
                      Score:{" "}
                      <strong className="text-slate-200 tabular-nums">
                        {calculateIssuePriorityScore(issue)}/100
                      </strong>
                    </span>
                    <span>
                      Example: <span className="line-through text-red-400/90">{issue.originalExample}</span>
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-blue-400" />
              <CardTitle>Current Practice Focus</CardTitle>
            </div>
            <CardDescription>
              Highest-priority target for your 20-minute daily session.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-4">
            {activeFocusRec ? (
              <>
                <div className="rounded-lg border border-slate-800 bg-[#0d1118] p-3.5">
                  <Badge variant="info" className="mb-2">
                    Priority #1 of 3 to 5 active
                  </Badge>
                  <h4 className="text-sm font-semibold text-slate-100">
                    {activeFocusRec.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {activeFocusRec.identifiedProblem}
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-200">
                      Targeted exercise:
                    </span>
                    <p className="mt-0.5 text-slate-400">
                      {activeFocusRec.targetedExercise}
                    </p>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">
                      Speaking check:
                    </span>
                    <p className="mt-0.5 text-slate-400">
                      {activeFocusRec.speakingExercise}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 pt-1 text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {activeFocusRec.estimatedMinutesPerDay} min core block
                    </span>
                    {activeFocusRec.verificationDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Verify {formatDate(activeFocusRec.verificationDate)}
                      </span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-400">
                No active priority selected yet. Activate three to five recommendations in Practice Plan.
              </p>
            )}
          </CardContent>
          <CardFooter>
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {state.practiceSessions.length} logged session(s)
            </span>
            <Button size="sm" variant="outline" asChild>
              <Link href="/practice">Start daily plan</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
