"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Alert } from "@/components/ui/alert";
import { DemoDataBanner } from "@/components/shared/demo-data-banner";
import { EmptyState } from "@/components/shared/empty-state";
import {
  IssuePriorityBadge,
  IssueStatusBadge,
  PriorityLevelBadge,
} from "@/components/shared/status-badge";
import {
  CorrectedExampleText,
  MarkedExampleText,
} from "@/components/shared/marked-example";
import { CreateIssueSchema } from "@/lib/validation/schemas";
import { useDashboard } from "@/lib/store/dashboard-store";
import { formatDate, todayIso } from "@/lib/utils";
import type { CategorySlug, IssuePriority, IssueStatus } from "@/types/domain";

function IssuesContent() {
  const { state, createIssue, updateIssue, deleteIssue, addIssueExample } = useDashboard();
  const searchParams = useSearchParams();
  const initialIssueId = searchParams.get("issue");

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(initialIssueId);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [minFreq, setMinFreq] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // Create issue modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newCat, setNewCat] = useState<CategorySlug>("grammar-control");
  const [newSubcat, setNewSubcat] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newOrig, setNewOrig] = useState("");
  const [newCorr, setNewCorr] = useState("");
  const [newRule, setNewRule] = useState("");
  const [newFreq, setNewFreq] = useState(1);
  const [newPriority, setNewPriority] = useState<IssuePriority>("medium");

  // Add supporting example state inside drawer
  const [exOrig, setExOrig] = useState("");
  const [exCorr, setExCorr] = useState("");
  const [exContext, setExContext] = useState("");
  const [exSelfCorrected, setExSelfCorrected] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minF = minFreq === "" ? 0 : Number(minFreq);
    const t = typeFilter.trim().toLowerCase();

    return state.issues.filter((i) => {
      if (catFilter !== "all" && i.categorySlug !== catFilter) return false;
      if (priorityFilter !== "all" && i.priority !== priorityFilter) return false;
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      if (minF > 0 && i.frequency < minF) return false;
      if (dateFrom && i.lastDetectedDate < dateFrom) return false;
      if (t && !i.subcategory.toLowerCase().includes(t)) return false;
      if (q) {
        const hay = `${i.issueCode} ${i.title} ${i.description} ${i.subcategory} ${i.originalExample}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.issues, search, catFilter, priorityFilter, statusFilter, minFreq, dateFrom, typeFilter]);

  const selectedIssue = state.issues.find((i) => i.id === selectedIssueId) ?? null;
  const selectedExamples = selectedIssue
    ? state.issueExamples.filter((e) => e.issueId === selectedIssue.id)
    : [];
  const selectedRecs = selectedIssue
    ? state.recommendations.filter((r) => r.issueId === selectedIssue.id)
    : [];

  function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = CreateIssueSchema.safeParse({
      categorySlug: newCat,
      subcategory: newSubcat,
      title: newTitle,
      description: newDesc,
      originalExample: newOrig,
      correctedExample: newCorr,
      ruleExplanation: newRule || undefined,
      frequency: Number(newFreq) || 1,
      priority: newPriority,
      severityScore: 3,
      persistenceScore: 3,
      communicationImpactScore: 3,
      professionalRelevanceScore: 3,
      easeOfImprovementScore: 3,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid issue fields.");
      return;
    }
    createIssue({
      categorySlug: parsed.data.categorySlug,
      subcategory: parsed.data.subcategory,
      title: parsed.data.title,
      description: parsed.data.description,
      originalExample: parsed.data.originalExample,
      correctedExample: parsed.data.correctedExample,
      ruleExplanation: parsed.data.ruleExplanation,
      frequency: parsed.data.frequency,
      errorRate: null,
      priority: parsed.data.priority,
      severityScore: parsed.data.severityScore,
      persistenceScore: parsed.data.persistenceScore,
      communicationImpactScore: parsed.data.communicationImpactScore,
      professionalRelevanceScore: parsed.data.professionalRelevanceScore,
      easeOfImprovementScore: parsed.data.easeOfImprovementScore,
      status: "open",
      linkedAssessmentId: null,
    });
    setCreateOpen(false);
    setNewTitle("");
    setNewSubcat("");
    setNewDesc("");
    setNewOrig("");
    setNewCorr("");
    setNewRule("");
    setNewFreq(1);
  }

  function handleAddExample(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedIssue || !exOrig.trim() || !exCorr.trim()) return;
    addIssueExample({
      issueId: selectedIssue.id,
      assessmentId: selectedIssue.linkedAssessmentId ?? null,
      originalSentence: exOrig.trim(),
      correctedSentence: exCorr.trim(),
      context: exContext.trim() || undefined,
      ruleExplanation: selectedIssue.ruleExplanation,
      selfCorrected: exSelfCorrected,
      detectedDate: todayIso(),
    });
    setExOrig("");
    setExCorr("");
    setExContext("");
    setExSelfCorrected(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Issues Database
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Recurring weaknesses are grouped under one underlying issue with supporting examples attached — never duplicated per occurrence.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New grouped issue
        </Button>
      </div>

      <DemoDataBanner compact />

      {/* Filter bar */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            <div className="xl:col-span-2 relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, code, example..."
                className="pl-9"
              />
            </div>
            <NativeSelect value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="all">All categories</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.shortName}</option>
              ))}
            </NativeSelect>
            <NativeSelect value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </NativeSelect>
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="practising">Practising</option>
              <option value="improving">Improving</option>
              <option value="resolved">Resolved</option>
            </NativeSelect>
            <Input
              type="number"
              min={0}
              placeholder="Min freq"
              value={minFreq}
              onChange={(e) => setMinFreq(e.target.value)}
            />
            <Input
              type="date"
              aria-label="Detected on or after"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Input
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                placeholder="Filter issue type (e.g., articles)"
                className="h-7 w-52 text-xs"
              />
              <span>
                Showing <strong className="text-slate-100">{filteredIssues.length}</strong> of {state.issues.length} grouped issue(s)
              </span>
            </div>
            {(search || catFilter !== "all" || priorityFilter !== "all" || statusFilter !== "all" || minFreq || dateFrom || typeFilter) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setCatFilter("all");
                  setPriorityFilter("all");
                  setStatusFilter("all");
                  setMinFreq("");
                  setDateFrom("");
                  setTypeFilter("");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Issues table */}
      {filteredIssues.length === 0 ? (
        <EmptyState
          title="No issues match your current filters"
          description="Try clearing filters or log a new grouped issue."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Issue</TableHead>
                  <TableHead>Category / Type</TableHead>
                  <TableHead className="text-right">Freq</TableHead>
                  <TableHead>Last Seen</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIssues.map((issue) => {
                  const cat = state.categories.find((c) => c.slug === issue.categorySlug);
                  const exCount = state.issueExamples.filter((e) => e.issueId === issue.id).length;
                  return (
                    <TableRow
                      key={issue.id}
                      onClick={() => setSelectedIssueId(issue.id)}
                      className="cursor-pointer"
                    >
                      <TableCell className="max-w-[340px]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-400">
                            {issue.issueCode}
                          </span>
                          <span className="font-medium text-slate-100 hover:text-blue-400">
                            {issue.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                          <MarkedExampleText
                            text={issue.markedExample ?? issue.originalExample}
                            markedClassName="font-semibold text-red-300"
                          />
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-slate-200">{cat?.shortName}</div>
                        <div className="text-slate-400">{issue.subcategory.replace(/_/g, " ")}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        <div className="font-semibold text-slate-100">{issue.frequency}</div>
                        <div className="text-slate-500">{exCount} ex.</div>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDate(issue.lastDetectedDate)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <IssuePriorityBadge priority={issue.priority} />
                          <PriorityLevelBadge level={issue.level} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <IssueStatusBadge status={issue.status} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Issue detail drawer */}
      <Sheet
        open={Boolean(selectedIssue)}
        onOpenChange={(open) => !open && setSelectedIssueId(null)}
      >
        <SheetContent side="right">
          {selectedIssue && (
            <div className="space-y-5 pr-4">
              <div>
                <span className="font-mono text-xs text-slate-400">
                  {selectedIssue.issueCode}
                </span>
                <SheetTitle className="mt-1">{selectedIssue.title}</SheetTitle>
                <p className="mt-1.5 text-sm text-slate-400">
                  {selectedIssue.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-300">Status</label>
                  <NativeSelect
                    value={selectedIssue.status}
                    onChange={(e) =>
                      updateIssue(selectedIssue.id, {
                        status: e.target.value as IssueStatus,
                      })
                    }
                    className="mt-1 h-8 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="practising">Practising</option>
                    <option value="improving">Improving</option>
                    <option value="resolved">Resolved</option>
                  </NativeSelect>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-300">Priority</label>
                  <NativeSelect
                    value={selectedIssue.priority}
                    onChange={(e) =>
                      updateIssue(selectedIssue.id, {
                        priority: e.target.value as IssuePriority,
                      })
                    }
                    className="mt-1 h-8 text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0d1118] p-3.5 text-xs space-y-1.5">
                <div>
                  <strong className="text-slate-200">Primary original:</strong>{" "}
                  <span className="line-through text-red-400">
                    <MarkedExampleText
                      text={selectedIssue.markedExample ?? selectedIssue.originalExample}
                    />
                  </span>
                </div>
                <div>
                  <strong className="text-slate-200">Corrected:</strong>{" "}
                  <CorrectedExampleText
                    original={selectedIssue.originalExample}
                    corrected={selectedIssue.correctedExample}
                    className="text-slate-300"
                  />
                </div>
                {selectedIssue.ruleExplanation && (
                  <div className="pt-1 text-slate-400">
                    <strong className="text-slate-200">Rule:</strong> {selectedIssue.ruleExplanation}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <PriorityLevelBadge level={selectedIssue.level} showLabel />
                <Badge variant="outline">
                  Benchmark: {selectedIssue.benchmarkVersion ?? "not recorded"}
                </Badge>
                <Badge variant="neutral">Frequency: {selectedIssue.frequency}</Badge>
                {selectedIssue.errorRate !== null && selectedIssue.errorRate !== undefined && (
                  <Badge variant="outline">
                    Rate: {selectedIssue.errorRate} {selectedIssue.errorRateUnit}
                  </Badge>
                )}
                <Badge variant="neutral">First: {formatDate(selectedIssue.firstDetectedDate)}</Badge>
                <Badge variant="neutral">Last: {formatDate(selectedIssue.lastDetectedDate)}</Badge>
              </div>

              {/* Linked recommendations */}
              {selectedRecs.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Linked Recommendation(s)
                  </h4>
                  {selectedRecs.map((r) => (
                    <div key={r.id} className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-2.5 text-xs">
                      <p className="font-semibold text-blue-200">{r.title}</p>
                      <p className="text-blue-300/80 mt-0.5">{r.targetedExercise}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Grouped supporting examples */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Supporting Examples ({selectedExamples.length})
                </h4>
                {selectedExamples.length === 0 ? (
                  <p className="text-xs text-slate-400">No extra examples logged yet.</p>
                ) : (
                  selectedExamples.map((ex) => (
                    <div key={ex.id} className="rounded-lg border border-slate-800 bg-[#0d1118]/70 p-3 text-xs space-y-1">
                      <div className="flex justify-between gap-2 text-[11px] text-slate-400">
                        <span>{ex.context ?? "Recorded occurrence"}</span>
                        <span>
                          {formatDate(ex.detectedDate)}
                          {ex.selfCorrected ? " · Self-corrected" : ""}
                        </span>
                      </div>
                      <p className="line-through text-red-400/90">{ex.originalSentence}</p>
                      <p className="text-emerald-400">{ex.correctedSentence}</p>
                    </div>
                  ))
                )}

                <form
                  onSubmit={handleAddExample}
                  className="rounded-lg border border-dashed border-slate-700 bg-[#0d1118]/40 p-3 space-y-2"
                >
                  <p className="text-xs font-semibold text-slate-200">
                    Add supporting example (increments frequency)
                  </p>
                  <Input
                    value={exOrig}
                    onChange={(e) => setExOrig(e.target.value)}
                    placeholder="Original sentence..."
                    className="h-8 text-xs"
                    required
                  />
                  <Input
                    value={exCorr}
                    onChange={(e) => setExCorr(e.target.value)}
                    placeholder="Corrected sentence..."
                    className="h-8 text-xs"
                    required
                  />
                  <Input
                    value={exContext}
                    onChange={(e) => setExContext(e.target.value)}
                    placeholder="Context (optional)"
                    className="h-8 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={exSelfCorrected}
                      onChange={(e) => setExSelfCorrected(e.target.checked)}
                    />
                    User self-corrected during speaking
                  </label>
                  <Button type="submit" size="sm" variant="outline">
                    Add example
                  </Button>
                </form>
              </div>

              <div className="border-t border-slate-800 pt-3 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  onClick={() => setDeleteTargetId(selectedIssue.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete issue
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Create issue dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Grouped Issue</DialogTitle>
            <DialogDescription>
              Group recurring errors under one issue record rather than creating duplicates.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateIssue} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-300">Category</label>
                <NativeSelect
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as CategorySlug)}
                  className="mt-1"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <label className="font-medium text-slate-300">Subcategory / type</label>
                <Input
                  value={newSubcat}
                  onChange={(e) => setNewSubcat(e.target.value)}
                  placeholder="e.g., articles"
                  className="mt-1"
                  required
                />
              </div>
            </div>
            <div>
              <label className="font-medium text-slate-300">Title</label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Short pattern name..."
                className="mt-1"
                required
              />
            </div>
            <div>
              <label className="font-medium text-slate-300">Description</label>
              <Textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Explain the recurring weakness..."
                className="mt-1 min-h-[64px]"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-300">Original example</label>
                <Input value={newOrig} onChange={(e) => setNewOrig(e.target.value)} className="mt-1" required />
              </div>
              <div>
                <label className="font-medium text-slate-300">Corrected example</label>
                <Input value={newCorr} onChange={(e) => setNewCorr(e.target.value)} className="mt-1" required />
              </div>
            </div>
            <div>
              <label className="font-medium text-slate-300">Rule explanation (optional)</label>
              <Input value={newRule} onChange={(e) => setNewRule(e.target.value)} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-300">Observed frequency</label>
                <Input type="number" min={1} value={newFreq} onChange={(e) => setNewFreq(Number(e.target.value))} className="mt-1" />
              </div>
              <div>
                <label className="font-medium text-slate-300">Priority</label>
                <NativeSelect value={newPriority} onChange={(e) => setNewPriority(e.target.value as IssuePriority)} className="mt-1">
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </NativeSelect>
              </div>
            </div>
            {formError && <Alert variant="danger">{formError}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit">Save issue</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
        title="Delete grouped issue?"
        description="This removes the issue and all supporting examples attached to it."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTargetId) {
            deleteIssue(deleteTargetId);
            setSelectedIssueId(null);
          }
        }}
      />
    </div>
  );
}

export default function IssuesPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-400">Loading issues...</div>}>
      <IssuesContent />
    </Suspense>
  );
}
