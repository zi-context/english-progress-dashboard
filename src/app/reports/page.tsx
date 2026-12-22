"use client";

import { useState } from "react";
import { Download, FileJson, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoDataBanner } from "@/components/shared/demo-data-banner";
import {
  PLAN_DELIVERABLES,
  buildFullDatasetExport,
  buildPlanDeliverable,
  buildReportRows,
  rowsToCsv,
  triggerDownload,
  type PlanDeliverableKey,
} from "@/lib/export/exporters";
import { useDashboard } from "@/lib/store/dashboard-store";

type ReportTab = "full" | "category" | "issue" | "vocabulary" | "progress" | "practice";

const REPORT_LABELS: Record<ReportTab, { title: string; description: string }> = {
  full: {
    title: "Full Assessment Report",
    description: "Complete raw measurements, denominators, and verification states structured for AI-assisted review.",
  },
  category: {
    title: "Category Report",
    description: "Seven independent category metrics alongside provisional benchmark versions.",
  },
  issue: {
    title: "Issue Report",
    description: "All grouped recurring weaknesses, error rates, priorities, levels, and original/corrected examples.",
  },
  vocabulary: {
    title: "Vocabulary Report",
    description: "Activation and Precision banks including spontaneous-use verification flags.",
  },
  progress: {
    title: "Progress Report",
    description: "Assessment-by-assessment longitudinal measurements preserving raw word counts and timing.",
  },
  practice: {
    title: "Practice Report",
    description: "Logged 20-minute daily sessions, block completion flags, and self-ratings.",
  },
};

export default function ReportsPage() {
  const { state } = useDashboard();
  const [reportType, setReportType] = useState<ReportTab>("full");

  const { headers, rows } = buildReportRows(state, reportType);

  function downloadCsv() {
    const csv = rowsToCsv(headers, rows);
    triggerDownload(
      csv,
      `english-dashboard-${reportType}-report.csv`,
      "text/csv;charset=utf-8;"
    );
  }

  function downloadJson() {
    const payload = buildReportRows(
      state,
      reportType,
      new Date().toISOString()
    ).jsonData;
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `english-dashboard-${reportType}-report.json`,
      "application/json"
    );
  }

  function downloadPlanDeliverable(key: PlanDeliverableKey, format: "csv" | "json") {
    const deliverable = buildPlanDeliverable(state, key, new Date().toISOString());
    if (format === "csv") {
      triggerDownload(
        rowsToCsv(deliverable.headers, deliverable.rows),
        `english-dashboard-${key}.csv`,
        "text/csv;charset=utf-8;"
      );
      return;
    }
    triggerDownload(
      JSON.stringify(deliverable.jsonData, null, 2),
      `english-dashboard-${key}.json`,
      "application/json"
    );
  }

  function downloadFullBundle() {
    triggerDownload(
      JSON.stringify(buildFullDatasetExport(state), null, 2),
      "english-dashboard-complete-dataset.json",
      "application/json"
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Reports &amp; Exports
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Export clean CSV and JSON reports ready for archiving or future analysis by an AI assistant.
          </p>
        </div>
        <Button size="sm" onClick={downloadFullBundle}>
          <Download className="h-4 w-4" />
          Export complete dataset (JSON)
        </Button>
      </div>

      <DemoDataBanner compact />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assessment plan deliverables</CardTitle>
          <CardDescription>
            The ten deliverables the plan requires, in plan order. Each one exports its own CSV and JSON of the data behind it.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-slate-800">
            {PLAN_DELIVERABLES.map((deliverable) => {
              const { rows: deliverableRows } = buildPlanDeliverable(state, deliverable.key);
              return (
                <li
                  key={deliverable.key}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100">{deliverable.label}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{deliverable.description}</p>
                    <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                      {deliverableRows.length} row{deliverableRows.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadPlanDeliverable(deliverable.key, "csv")}
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      CSV
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadPlanDeliverable(deliverable.key, "json")}
                    >
                      <FileJson className="h-4 w-4" />
                      JSON
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div>
        <h2 className="text-lg font-semibold text-slate-100">Other report views</h2>
        <p className="mt-1 text-sm text-slate-400">
          The original dataset views, kept alongside the plan deliverables.
        </p>
      </div>

      <Tabs value={reportType} onValueChange={(v) => setReportType(v as ReportTab)}>
        <TabsList>
          <TabsTrigger value="full">Full Assessment</TabsTrigger>
          <TabsTrigger value="category">Category</TabsTrigger>
          <TabsTrigger value="issue">Issues</TabsTrigger>
          <TabsTrigger value="vocabulary">Vocabulary</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
          <TabsTrigger value="practice">Practice</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{REPORT_LABELS[reportType].title}</CardTitle>
            <CardDescription>
              {REPORT_LABELS[reportType].description} ({rows.length} row{rows.length === 1 ? "" : "s"})
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={downloadCsv}>
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={downloadJson}>
              <FileJson className="h-4 w-4" />
              Export JSON
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              No records available in this report yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {headers.slice(0, 7).map((h) => (
                    <TableHead key={h}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.slice(0, 25).map((row, idx) => (
                  <TableRow key={idx}>
                    {headers.slice(0, 7).map((h) => (
                      <TableCell key={h} className="text-xs max-w-[200px] truncate">
                        {String(row[h] ?? "—")}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {rows.length > 25 && (
            <div className="border-t border-slate-800 px-4 py-2.5 text-xs text-slate-400">
              Showing first 25 preview rows. Export CSV or JSON to download all {rows.length} rows.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
