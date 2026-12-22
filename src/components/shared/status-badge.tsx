import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Info,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  AssessmentStatus,
  EvaluationStatus,
  IssuePriority,
  IssueStatus,
  MeasurementConfidence,
  PriorityLevel,
  VocabularyStatus,
} from "@/types/domain";

export function EvaluationBadge({
  status,
  label,
}: {
  status: EvaluationStatus;
  label?: string;
}) {
  switch (status) {
    case "serious_problem":
      return (
        <Badge variant="danger">
          <AlertOctagon className="h-3 w-3" />
          {label ?? "Serious gap"}
        </Badge>
      );
    case "needs_attention":
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" />
          {label ?? "Needs attention"}
        </Badge>
      );
    case "verified_improvement":
    case "meets_target":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          {label ?? "Meets target"}
        </Badge>
      );
    case "informational":
      return (
        <Badge variant="info">
          <Info className="h-3 w-3" />
          {label ?? "Informational"}
        </Badge>
      );
    case "descriptive":
      return (
        <Badge variant="neutral">
          <Info className="h-3 w-3" />
          {label ?? "Descriptive only"}
        </Badge>
      );
    case "not_assessed":
    default:
      return (
        <Badge variant="neutral">
          <CircleDashed className="h-3 w-3" />
          {label ?? "Not assessed"}
        </Badge>
      );
  }
}

export function IssuePriorityBadge({ priority }: { priority: IssuePriority }) {
  if (priority === "high") {
    return (
      <Badge variant="danger">
        <AlertOctagon className="h-3 w-3" />
        High priority
      </Badge>
    );
  }
  if (priority === "medium") {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3 w-3" />
        Medium
      </Badge>
    );
  }
  return (
    <Badge variant="neutral">
      <Info className="h-3 w-3" />
      Low
    </Badge>
  );
}

const LEVEL_LABELS: Record<PriorityLevel, string> = {
  P1: "P1 · highest",
  P2: "P2 · medium",
  P3: "P3 · lowest",
};

/**
 * P1 / P2 / P3 chip derived from the weighted priority score, shown next to the
 * existing high/medium/low priority badge.
 */
export function PriorityLevelBadge({
  level,
  showLabel = false,
}: {
  level: PriorityLevel;
  showLabel?: boolean;
}) {
  const variant = level === "P1" ? "danger" : level === "P2" ? "warning" : "neutral";
  return (
    <Badge variant={variant} title={`Priority level ${level}`}>
      {showLabel ? LEVEL_LABELS[level] : level}
    </Badge>
  );
}

export function ConfidenceBadge({
  confidence,
}: {
  confidence: MeasurementConfidence | null | undefined;
}) {
  if (!confidence) {
    return <span className="text-xs text-slate-500">not recorded</span>;
  }
  const variant =
    confidence === "high" ? "success" : confidence === "medium" ? "warning" : "danger";
  return (
    <Badge variant={variant} className="capitalize">
      {confidence}
    </Badge>
  );
}

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  switch (status) {
    case "open":
      return (
        <Badge variant="danger">
          <AlertOctagon className="h-3 w-3" />
          Open
        </Badge>
      );
    case "practising":
      return (
        <Badge variant="info">
          <Info className="h-3 w-3" />
          Practising
        </Badge>
      );
    case "improving":
      return (
        <Badge variant="warning">
          <TrendingUp className="h-3 w-3" />
          Improving
        </Badge>
      );
    case "resolved":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          Resolved
        </Badge>
      );
  }
}

export function AssessmentStatusBadge({ status }: { status: AssessmentStatus }) {
  switch (status) {
    case "verified":
    case "approved":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          Verified
        </Badge>
      );
    case "discrepancy_review":
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" />
          Review required
        </Badge>
      );
    case "awaiting_run_b":
      return (
        <Badge variant="info">
          <Info className="h-3 w-3" />
          Awaiting Run B
        </Badge>
      );
    case "archived":
      return (
        <Badge variant="neutral">
          <CircleDashed className="h-3 w-3" />
          Archived
        </Badge>
      );
    case "draft":
    default:
      return (
        <Badge variant="neutral">
          <CircleDashed className="h-3 w-3" />
          Draft
        </Badge>
      );
  }
}

export function VocabularyStatusBadge({ status }: { status: VocabularyStatus }) {
  switch (status) {
    case "active":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" />
          Active (verified)
        </Badge>
      );
    case "practising":
      return (
        <Badge variant="info">
          <Info className="h-3 w-3" />
          Practising
        </Badge>
      );
    case "learning":
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3 w-3" />
          Learning
        </Badge>
      );
    case "new":
    default:
      return (
        <Badge variant="neutral">
          <CircleDashed className="h-3 w-3" />
          New
        </Badge>
      );
  }
}
