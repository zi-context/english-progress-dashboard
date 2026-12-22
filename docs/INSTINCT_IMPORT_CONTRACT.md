# Instinct Assessment JSON Import Contract (`v1.0.0`)

This document defines the validated JSON payload accepted by the **Assessments → Import** workflow (`InstinctImportPayloadSchema` in `src/lib/validation/schemas.ts`).

> **Note:** No live Instinct API connection is fabricated or assumed. Use this contract for manual JSON uploads, automated n8n pipelines, or future Instinct exports.

## Top-Level Structure

| Field | Type | Required | Description |
|---|---|---|---|
| `contractVersion` | `"1.0.0"` | Yes | Import contract version. |
| `source` | `"instinct" \| "n8n" \| "manual" \| "csv"` | Yes | Producer identifier. |
| `isDemo` | `boolean` | No | Set `true` for historical/example data; defaults to `false`. |
| `assessment` | `object` | Yes | Core assessment metadata and raw timing/word denominators. |
| `run` | `object` | Yes | Immutable analysis run (`"A"` or `"B"`). |
| `measurements` | `array` | Yes | Raw numeric measurements with optional `numerator` and `denominator`. |
| `issues` | `array` | No | Grouped recurring issues and supporting examples. |
| `vocabularyCandidates` | `array` | No | Optional activation or precision vocabulary entries. |

## Strict Data Integrity Rules

1. **Preserve Raw Denominators**: Provide `numerator` and `denominator` whenever a metric is a rate or percentage (e.g., `128 / 10000` for local grammar errors per 100 words).
2. **Never Fabricate Missing Metrics**: Omit or pass `numericValue: null` with `verificationStatus: "not_assessed"` for unassessed categories such as Vocabulary Activation or Precision.
3. **Immutable Dual Runs**: Import Run A and Run B separately with the same `assessment.name` and `assessment.assessmentDate` (or matching `targetAssessmentId`). Disagreements are never averaged automatically.
4. **Within-Turn Pauses Only**: Fluency `long_pause_count` and `total_pause_duration_seconds` must exclude silence between separate speaking turns.
5. **Descriptive Metrics**: Flag exploratory or descriptive metrics (e.g., `subordination_pct`, `vocab_range_b2_plus_pct`, `and_chain_proxy_pct`) with `isDescriptiveOnly: true`.

## Measurement Confidence & Limitations

Each entry in `measurements` may carry:

| Field | Type | Required | Description |
|---|---|---|---|
| `confidence` | `"high" \| "medium" \| "low"` | No | How much the measurement can be trusted. Unset renders as "not recorded". |
| `limitations` | `string` | No | Known weaknesses of the method or data behind the number. Unset renders as "not recorded". |

Both are preserved on the verified measurement created when an assessment is approved.

## Issue Benchmark Version & Marked Example

Each entry in `issues` may carry:

| Field | Type | Required | Description |
|---|---|---|---|
| `benchmarkVersion` | `string` | No | Versioned benchmark the issue was measured against. |
| `markedExample` | `string` | No | The original sentence with the differing words wrapped in `**double asterisks**`. Falls back to `originalExample` when absent. |

## Minimal Example Payload

```json
{
  "contractVersion": "1.0.0",
  "source": "instinct",
  "isDemo": false,
  "assessment": {
    "name": "Q1 Spontaneous Speaking Check-in",
    "assessmentDate": "2027-01-15",
    "datasetDescription": "Five recorded workplace standup and problem-solving monologues.",
    "sourceRecordings": [
      { "id": "rec-1", "label": "Standup Update", "durationSeconds": 620 }
    ],
    "transcripts": [
      { "id": "tr-1", "label": "Standup Transcript", "wordCount": 1150 }
    ],
    "totalWordCount": 1150,
    "recordingDurationSeconds": 620,
    "actualSpeakingSeconds": 438,
    "assessmentVersion": "1.0.0",
    "taskContext": {
      "topics": ["project planning", "risk mitigation"],
      "difficulty": "B2 operational",
      "register": "semi-formal workplace"
    }
  },
  "run": {
    "runLabel": "A",
    "analyzerName": "Instinct Analyzer",
    "analyzerVersion": "2.1.0",
    "notes": "Primary pass using original audio timestamps."
  },
  "measurements": [
    {
      "categorySlug": "grammar-control",
      "metricKey": "local_grammar_errors_per_100",
      "metricName": "Local grammar errors / 100 words",
      "numericValue": 1.04,
      "unit": "errors / 100w",
      "numerator": 12,
      "denominator": 1150,
      "verificationStatus": "pending",
      "isPrimary": true,
      "isDescriptiveOnly": false
    }
  ],
  "issues": [],
  "vocabularyCandidates": []
}
```
