# English Progress & B2 Assessment Dashboard

A personal English proficiency measurement system designed to analyze real spoken conversations, identify recurring weaknesses, track longitudinal progress, and guide focused daily practice toward **CEFR B2**—built with strict analytical integrity and zero misleading composite averages.

## Core Questions Answered

1. What is my current English proficiency?
2. What are my biggest weaknesses?
3. What exactly am I doing wrong?
4. Am I improving over time?
5. What should I practise next?

## Seven Independent Assessment Categories

| Category | Primary Metrics | Provisional B2 Benchmark |
|---|---|---|
| **Grammar Control** | Local grammar errors / 100 words | `<= 0.8` errors / 100w |
| **Sentence Construction** | Multi-clause completion · Structural errors / 100 words | `>= 85%` · `<= 0.5` errors / 100w |
| **Vocabulary Activation** | 40-situation retrieval test · Blocking lexical gaps | `>= 80%` · `<= 10%` |
| **Vocabulary Precision** | Incorrect word choices / 100 words | `<= 0.5` errors / 100w |
| **Linking Flexibility** | Relationship types covered · Multi-form types | `>= 5/7` · `>= 4/7` |
| **Fluency** | Articulation rate, recording rate, speech time %, pauses (`>= 2s` within turn), fillers | Evaluated with behavioral B2 descriptors |
| **Conciseness** | And-chain proxy (descriptive) · Meaning-preserving reformulation | `>= 85%` reformulation |

> **Important:** All numeric targets are **operational/provisional benchmarks**, not official CEFR thresholds. Vocabulary Range (`% B2+ lemmas`) and Subordination (`15%`) remain descriptive/exploratory and unscored.

## Tech Stack

- **Next.js** (App Router, TypeScript, `src/` directory)
- **Tailwind CSS** & **shadcn/ui** (Radix UI primitives)
- **Recharts** (analytical charts only when data supports them)
- **Lucide React** icons
- **Zod** validation
- **Supabase** (PostgreSQL + Auth, optional via env vars)

## Dual-Mode Operation

- **Local / Demo Mode (Default when no env vars are set):** Automatically loads a clearly badged **Historical Example Baseline** dataset persisted to `localStorage`. Unassessed categories (**Vocabulary Activation**, **Vocabulary Precision**, **Conciseness reformulation**) remain `"Not assessed"`.
- **Supabase Mode:** Automatically enabled when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured.

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment variables for Supabase mode
cp .env.example .env.local

# 3. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Never commit `.env.local` or expose private/service-role keys in client-side code.

## Supabase Database Setup

1. Create a Supabase project.
2. Run the migrations in order via the Supabase SQL Editor or Supabase CLI:
   - `supabase/migrations/001_initial_schema.sql` (12 normalized tables, indexes, triggers, immutability guards, RLS scaffolding)
   - `supabase/migrations/002_seed_categories_and_benchmarks.sql` (7 categories + 9 initial provisional B2 benchmarks)
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.

## Verification & Checks

```bash
# Calculation, benchmark, discrepancy, Zod & export verification script
npx tsx scripts/verify-calculations.ts

# TypeScript check
npx tsc --noEmit

# Linting
npm run lint

# Production build
npm run build
```

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Instinct JSON Import Contract](docs/INSTINCT_IMPORT_CONTRACT.md)

## Pending External Integrations

- Live **Instinct** assessment API connector (JSON import contract is implemented and validated locally).
- **n8n** automation webhook endpoint (env variable placeholder prepared).
- Hosted **Supabase** instance provisioning & live Auth flow testing (full SQL schema and client/server helpers included).

## Workflow

`Assessment → Run A/B Comparison & Approval → Verified Measurements → Grouped Issues → Priority Recommendations (3 to 5 active) → 20-Min Daily Practice → Reassessment → Progress`
