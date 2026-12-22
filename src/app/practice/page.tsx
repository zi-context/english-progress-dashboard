"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DemoDataBanner } from "@/components/shared/demo-data-banner";
import { PriorityLevelBadge } from "@/components/shared/status-badge";
import {
  ACTIVE_PRIORITY_MAX,
  ACTIVE_PRIORITY_MIN,
  calculateRecommendationPriorityScore,
} from "@/lib/calculations/metrics";
import { useDashboard } from "@/lib/store/dashboard-store";
import { formatDate, todayIso } from "@/lib/utils";
import type { RecommendationStatus } from "@/types/domain";

export default function PracticePlanPage() {
  const {
    state,
    updateRecommendationStatus,
    createPracticeSession,
    deletePracticeSession,
    recordVerificationResult,
  } = useDashboard();

  const [capError, setCapError] = useState<string | null>(null);

  // Daily 20-minute session builder
  const activePriorities = [...state.recommendations]
    .filter((r) => r.status === "active_priority")
    .sort((a, b) => (a.priorityRank ?? 99) - (b.priorityRank ?? 99));

  const queuedRecs = state.recommendations.filter(
    (r) => r.status !== "active_priority"
  );

  const [selectedRecId, setSelectedRecId] = useState(
    activePriorities[0]?.id ?? state.recommendations[0]?.id ?? ""
  );
  const [reviewDone, setReviewDone] = useState(false);
  const [exerciseDone, setExerciseDone] = useState(false);
  const [speakingDone, setSpeakingDone] = useState(false);
  const [verificationDone, setVerificationDone] = useState(false);
  const [sessionNotes, setSessionNotes] = useState("");
  const [selfRating, setSelfRating] = useState(4);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Verification outcome state
  const [verOutcome, setVerOutcome] = useState<
    "passed" | "improved_not_passed" | "no_change" | "regressed"
  >("improved_not_passed");
  const [verNote, setVerNote] = useState("");

  function handleStatusToggle(recId: string, nextStatus: RecommendationStatus) {
    setCapError(null);
    const res = updateRecommendationStatus(recId, nextStatus);
    if (!res.ok) {
      setCapError(res.error ?? "Could not update priority status.");
    }
  }

  function handleLogSession(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRecId) return;
    createPracticeSession({
      sessionDate: todayIso(),
      recommendationId: selectedRecId,
      durationMinutes: 20,
      reviewCompleted: reviewDone,
      targetedExerciseCompleted: exerciseDone,
      spontaneousSpeakingCompleted: speakingDone,
      verificationCompleted: verificationDone,
      notes: sessionNotes.trim() || undefined,
      selfRating,
    });
    setReviewDone(false);
    setExerciseDone(false);
    setSpeakingDone(false);
    setVerificationDone(false);
    setSessionNotes("");
    setSavedNotice("Logged 20-minute practice session.");
    setTimeout(() => setSavedNotice(null), 3500);
  }

  function handleRecordVerification() {
    const rec = state.recommendations.find((r) => r.id === selectedRecId);
    if (!rec || !verNote.trim()) return;
    recordVerificationResult({
      recommendationId: rec.id,
      issueId: rec.issueId,
      verificationDate: todayIso(),
      outcome: verOutcome,
      evidenceNote: verNote.trim(),
    });
    setVerNote("");
    setSavedNotice(`Recorded verification outcome for "${rec.title}".`);
    setTimeout(() => setSavedNotice(null), 3500);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Practice Plan
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Designed for <strong className="text-slate-200">~20 minutes per day</strong>. Active priorities are capped at <strong className="text-slate-200">{ACTIVE_PRIORITY_MAX}</strong>, and the plan says keep this to <strong className="text-slate-200">{ACTIVE_PRIORITY_MIN} to {ACTIVE_PRIORITY_MAX}</strong>. Every priority is linked directly to a verified issue.
        </p>
      </div>

      <DemoDataBanner compact />

      {activePriorities.length > ACTIVE_PRIORITY_MIN && (
        <Alert variant="warning" className="text-xs">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {activePriorities.length} active priorities. The plan says keep this to{" "}
            {ACTIVE_PRIORITY_MIN} to {ACTIVE_PRIORITY_MAX}.
          </span>
        </Alert>
      )}
      {capError && (
        <Alert variant="warning" className="text-xs">
          <AlertOctagon className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{capError}</span>
        </Alert>
      )}
      {savedNotice && (
        <Alert variant="success" className="text-xs">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{savedNotice}</span>
        </Alert>
      )}

      {/* Daily 20-minute practice card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="text-base">Today&apos;s 20-Minute Session</CardTitle>
              <CardDescription>
                Structured four-block workflow: Review → Targeted Exercise → Spontaneous Speaking → Verification.
              </CardDescription>
            </div>
            <Badge variant="info">
              <Clock className="h-3 w-3" />
              20 min total
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogSession} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-slate-300">Target recommendation</label>
                <NativeSelect
                  value={selectedRecId}
                  onChange={(e) => setSelectedRecId(e.target.value)}
                  className="mt-1"
                >
                  {state.recommendations.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.status === "active_priority" ? `[Priority #${r.priorityRank}] ` : "[Queued] "}
                      {r.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-300">Self-check rating (1–5)</label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={selfRating}
                  onChange={(e) => setSelfRating(Number(e.target.value))}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "1. Review (3 min)", desc: "Inspect recent example & rule", checked: reviewDone, set: setReviewDone },
                { label: "2. Targeted Exercise (6 min)", desc: "Controlled drill on pattern", checked: exerciseDone, set: setExerciseDone },
                { label: "3. Spontaneous Speaking (8 min)", desc: "Unscripted voice recording", checked: speakingDone, set: setSpeakingDone },
                { label: "4. Verification (3 min)", desc: "Replay & count errors", checked: verificationDone, set: setVerificationDone },
              ].map((block) => (
                <label
                  key={block.label}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#0d1118] p-3 cursor-pointer hover:border-slate-700 hover:bg-slate-800/40"
                >
                  <Checkbox
                    checked={block.checked}
                    onCheckedChange={(v) => block.set(Boolean(v))}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{block.label}</div>
                    <div className="text-[11px] text-slate-400">{block.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <Textarea
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Optional note: what improved or felt tricky during spontaneous speaking..."
              className="min-h-[64px] text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  value={verOutcome}
                  onChange={(e) => setVerOutcome(e.target.value as typeof verOutcome)}
                  className="h-8 w-44 text-xs"
                >
                  <option value="passed">Verification: Passed</option>
                  <option value="improved_not_passed">Improved (not passed)</option>
                  <option value="no_change">No change</option>
                  <option value="regressed">Regressed</option>
                </NativeSelect>
                <Input
                  value={verNote}
                  onChange={(e) => setVerNote(e.target.value)}
                  placeholder="Evidence note to log verification..."
                  className="h-8 w-56 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRecordVerification}
                  disabled={!verNote.trim()}
                >
                  Log verification
                </Button>
              </div>
              <Button type="submit" size="sm">
                <CheckCircle2 className="h-4 w-4" />
                Save 20-min session
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Active Priorities (3-5) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-lg font-semibold text-slate-100">
            Active Priorities ({activePriorities.length} / {ACTIVE_PRIORITY_MAX} max)
          </h2>
          <span className="text-xs text-slate-400">
            Ranked by frequency, severity, persistence, communication impact, professional relevance &amp; ease.
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {activePriorities.map((rec) => {
            const score = calculateRecommendationPriorityScore(rec);
            return (
              <Card key={rec.id} className="flex flex-col border-blue-500/35">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="info">Priority #{rec.priorityRank}</Badge>
                      <PriorityLevelBadge level={rec.level} />
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      Score {score}/100
                    </span>
                  </div>
                  <CardTitle className="text-sm mt-1">{rec.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 space-y-2 text-xs text-slate-300">
                  <div>
                    <strong className="text-slate-100">1. Problem:</strong> {rec.identifiedProblem}
                  </div>
                  <div>
                    <strong className="text-slate-100">2. Evidence:</strong> {rec.evidence}
                  </div>
                  <div>
                    <strong className="text-slate-100">3. Explanation:</strong> {rec.explanation}
                  </div>
                  <div>
                    <strong className="text-slate-100">4. Targeted exercise:</strong> {rec.targetedExercise}
                  </div>
                  <div>
                    <strong className="text-slate-100">5. Speaking exercise:</strong> {rec.speakingExercise}
                  </div>
                  <div>
                    <strong className="text-slate-100">6. Success criteria:</strong> {rec.successCriteria}
                  </div>
                  <div className="flex items-center gap-2 text-slate-400 pt-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <strong className="text-slate-200">7. Verify:</strong> {formatDate(rec.verificationDate)}
                  </div>
                  <div>
                    <strong className="text-slate-100">8. Result:</strong> {rec.result ?? "Pending"}
                  </div>
                </CardContent>
                <CardFooter>
                  <span className="text-[11px] text-slate-400">
                    ~{rec.estimatedMinutesPerDay} min/day
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStatusToggle(rec.id, "queued")}
                  >
                    Move to queue
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Queued Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Queued / Completed Recommendations ({queuedRecs.length})
          </CardTitle>
          <CardDescription>
            Promote an item only after demoting an active priority. The plan allows {ACTIVE_PRIORITY_MIN} to {ACTIVE_PRIORITY_MAX} at once.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recommendation</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {queuedRecs.map((rec) => (
                <TableRow key={rec.id}>
                  <TableCell>
                    <div className="font-medium text-xs text-slate-100">{rec.title}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{rec.identifiedProblem}</p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-xs">
                    {calculateRecommendationPriorityScore(rec)}/100
                  </TableCell>
                  <TableCell>
                    <Badge variant={rec.status === "verified_pass" ? "success" : "neutral"}>
                      {rec.status.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusToggle(rec.id, "active_priority")}
                    >
                      Set active
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Session Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Completed Practice Sessions ({state.practiceSessions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Blocks Completed</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.practiceSessions.map((ps) => {
                const rec = state.recommendations.find((r) => r.id === ps.recommendationId);
                const blocks = [
                  ps.reviewCompleted && "Review",
                  ps.targetedExerciseCompleted && "Drill",
                  ps.spontaneousSpeakingCompleted && "Speaking",
                  ps.verificationCompleted && "Verify",
                ].filter(Boolean) as string[];
                return (
                  <TableRow key={ps.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatDate(ps.sessionDate)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-100">
                      {rec?.title ?? ps.recommendationId}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="flex flex-wrap gap-1">
                        {blocks.length > 0 ? (
                          blocks.map((b) => <Badge key={b} variant="success">{b}</Badge>)
                        ) : (
                          <Badge variant="neutral">0 blocks</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-400 max-w-xs">
                      {ps.notes ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete session"
                        onClick={() => deletePracticeSession(ps.id)}
                      >
                        <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-400" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
