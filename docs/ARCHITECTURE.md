# Architecture Overview — English Progress & B2 Assessment Dashboard

## Core Workflow

```text
Assessment (Run A + Run B)
  → Discrepancy Review & Human Approval (Audit Logged)
    → Verified Measurements (Raw Numerator / Denominator + Versioned Provisional Benchmarks)
      → Grouped Issues & Supporting Examples
        → Priority Recommendations (3 to 5 Active)
          → 20-Minute Daily Practice Sessions
            → Reassessment & Verification Results
              → Progress Analysis (Zero Fabricated Trends)
```

## Technology Stack

- **Framework**: Next.js (App Router, `src/` directory) with React and TypeScript.
- **Styling & UI**: Tailwind CSS + shadcn/ui components built on Radix UI primitives, `class-variance-authority`, and `tailwind-merge`.
- **Charts**: Recharts (rendered strictly when sufficient verified data exists).
- **Icons**: Lucide React.
- **Validation**: Zod schemas across import payloads, forms, benchmark versions, and vocabulary verification gates.
- **Database & Auth**: Supabase PostgreSQL (`@supabase/supabase-js`, `@supabase/ssr`) with a 12-table normalized schema and RLS scaffolding.

## Dual-Mode Data Architecture

1. **Supabase Mode**: Activated automatically when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are defined. Uses `src/lib/supabase/client.ts` and `src/lib/supabase/server.ts`.
2. **Local / Demo Mode**: Activated automatically when Supabase credentials are absent. Powered by `DashboardProvider` (`src/lib/store/dashboard-store.tsx`) backed by `localStorage`, initialized with the clearly labeled **Historical Example Baseline** dataset (`isDemo: true`).

## Analytical Integrity Guarantees

- **No composite average**: The 7 categories remain independent; no single blended score hides category-specific weaknesses.
- **Confidence & limitations**: Every measurement can carry a `confidence` (`high`/`medium`/`low`) and free-text `limitations`. Seeded rows leave both unset and render as "not recorded".
- **P1 / P2 / P3 levels**: Issues and recommendations carry a level derived from their existing weighted score (>= 70 P1, >= 45 P2, otherwise P3).
- **Explicit unassessed states**: Vocabulary Activation, Vocabulary Precision, and Conciseness reformulation display `"Not assessed"` until real evidence is supplied.
- **Provisional benchmarks**: Versioned in the `benchmarks` table independently of historical `measurements`, so updating a target never rewrites past assessments.
- **Immutable dual runs**: `assessment_runs` keeps Run A and Run B payloads untouched. A PostgreSQL trigger (`prevent_immutable_run_mutation`) prevents in-place overwrites in Supabase, and the local store preserves original run snapshots unchanged.
- **No auto-averaging**: Run A vs Run B discrepancies require explicit human selection (`A`, `B`, or `manual_override`) with an audit reason logged to `audit_logs`.
- **Spontaneous-use gate**: Both Zod validation and a PostgreSQL `CHECK` constraint prevent marking a vocabulary entry `active` unless `spontaneous_use_verified` is `true`.
- **3 to 5 priority cap**: The Practice Plan allows three to five `active_priority` recommendations. It warns from the fourth upward and blocks a sixth, so daily 20-minute practice stays focused.

## Directory Structure

```text
src/
  app/
    page.tsx                     # Overview
    progress/page.tsx            # Progress & longitudinal comparisons
    assessments/
      page.tsx                   # Assessment list & JSON/CSV import
      [id]/page.tsx              # Run A vs Run B comparison & approval workflow
    categories/
      page.tsx                   # 7-category directory
      [slug]/page.tsx            # Reusable 5-tab category detail view
    issues/page.tsx              # Grouped issues database & detail drawer
    vocabulary/page.tsx          # Activation & Precision vocabulary banks
    practice/page.tsx            # 3 to 5 priority plan & 20-minute daily session tracker
    reports/page.tsx             # plan deliverables A-J, 6 report views & CSV/JSON exports
    settings/page.tsx            # Benchmarks manager, Instinct contract, audit log
  components/
    ui/                          # shadcn/ui primitives
    layout/                      # Collapsible sidebar, mobile drawer, header
    shared/                      # StatusBadge, MetricTooltip, EmptyState, DemoDataBanner
    categories/                  # CategoryDetailTemplate & 7 category panels
    assessments/                 # ImportAssessmentDialog & RunComparisonView
    issues/                      # IssueDetailDrawer & CreateIssueDialog
    vocabulary/                  # VocabularyDialog & SpontaneousUseDialog
  lib/
    calculations/metrics.ts      # Pure rate, benchmark, priority & discrepancy functions
    data/
      glossary.ts                # Plain-language tooltips for analytical terms
      seed-data.ts               # Historical Example Baseline dataset
    export/exporters.ts          # CSV & JSON exporters + AI-ready full dump
    store/dashboard-store.tsx    # Local/Demo CRUD store + audit logging
    supabase/                    # Browser & server Supabase clients
    validation/schemas.ts        # Zod schemas including Instinct contract
    utils.ts                     # Shared formatting helpers
  types/domain.ts                # Normalized TypeScript entity definitions
supabase/migrations/
  001_initial_schema.sql         # 12-table PostgreSQL schema, triggers, indexes, RLS
  002_seed_categories_and_benchmarks.sql
```
