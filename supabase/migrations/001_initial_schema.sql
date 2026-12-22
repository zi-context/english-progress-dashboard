-- English Progress & B2 Assessment Dashboard
-- Migration 001: Normalized 12-Table Core Schema
-- Compatible with PostgreSQL 15+ / Supabase

create extension if not exists "pgcrypto";

-- Shared trigger function for updated_at timestamps
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text not null,
  description text not null,
  what_it_measures text not null,
  exclusions_note text,
  display_order integer not null check (display_order > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. benchmarks (stored independently and versioned)
create table if not exists public.benchmarks (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  benchmark_name text not null,
  metric_key text not null,
  metric_label text not null,
  target_value numeric not null,
  target_display text not null,
  unit text not null,
  direction text not null check (direction in ('higher', 'lower')),
  version text not null,
  date_introduced date not null default current_date,
  justification text not null,
  status text not null default 'provisional' check (status in ('provisional', 'validated')),
  is_active boolean not null default true,
  is_exploratory boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (metric_key, version)
);

-- 3. assessments
create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  assessment_date date not null,
  dataset_description text not null,
  source_recordings jsonb not null default '[]'::jsonb,
  transcripts jsonb not null default '[]'::jsonb,
  total_word_count integer not null check (total_word_count >= 0),
  recording_duration_seconds numeric not null check (recording_duration_seconds >= 0),
  actual_speaking_seconds numeric not null check (actual_speaking_seconds >= 0),
  assessment_version text not null default '1.0.0',
  status text not null default 'draft' check (
    status in ('draft', 'awaiting_run_b', 'discrepancy_review', 'approved', 'verified', 'archived')
  ),
  task_context jsonb not null default '{}'::jsonb,
  is_demo boolean not null default false,
  approved_at timestamptz,
  approved_by text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. assessment_runs (immutable Run A and Run B analysis outputs)
create table if not exists public.assessment_runs (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  run_label text not null check (run_label in ('A', 'B')),
  analyzer_name text not null,
  analyzer_version text not null default '1.0.0',
  submitted_at timestamptz not null default timezone('utc', now()),
  raw_payload jsonb not null default '{}'::jsonb,
  metrics_snapshot jsonb not null default '[]'::jsonb,
  classifications_snapshot jsonb not null default '[]'::jsonb,
  notes text,
  is_immutable boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  unique (assessment_id, run_label)
);

-- Prevent accidental modification of immutable raw run payloads
create or replace function public.prevent_immutable_run_mutation()
returns trigger
language plpgsql
as $$
begin
  if old.is_immutable and (
    new.raw_payload is distinct from old.raw_payload or
    new.metrics_snapshot is distinct from old.metrics_snapshot or
    new.classifications_snapshot is distinct from old.classifications_snapshot
  ) then
    raise exception 'Immutable assessment_runs rows cannot be modified. Record manual overrides in measurements and audit_logs.';
  end if;
  return new;
end;
$$;

-- 5. measurements (raw numerators/denominators preserved alongside computed value)
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  source_run_id uuid references public.assessment_runs(id) on delete set null,
  source_run_label text not null check (source_run_label in ('A', 'B', 'verified', 'manual_override')),
  category_id uuid not null references public.categories(id) on delete restrict,
  metric_key text not null,
  metric_name text not null,
  numeric_value numeric,
  unit text not null,
  numerator numeric,
  denominator numeric,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'disputed', 'verified', 'not_assessed', 'descriptive_only')
  ),
  benchmark_id uuid references public.benchmarks(id) on delete set null,
  benchmark_version text,
  is_descriptive_only boolean not null default false,
  is_primary boolean not null default false,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. issues (grouped recurring weaknesses, never duplicated per occurrence)
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  issue_code text not null unique,
  user_id uuid references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  subcategory text not null,
  title text not null,
  description text not null,
  original_example text not null,
  corrected_example text not null,
  rule_explanation text,
  frequency integer not null default 0 check (frequency >= 0),
  error_rate numeric,
  error_rate_unit text,
  first_detected_date date not null,
  last_detected_date date not null,
  priority text not null check (priority in ('high', 'medium', 'low')),
  severity_score smallint not null default 3 check (severity_score between 1 and 5),
  persistence_score smallint not null default 3 check (persistence_score between 1 and 5),
  communication_impact_score smallint not null default 3 check (communication_impact_score between 1 and 5),
  professional_relevance_score smallint not null default 3 check (professional_relevance_score between 1 and 5),
  ease_of_improvement_score smallint not null default 3 check (ease_of_improvement_score between 1 and 5),
  status text not null default 'open' check (status in ('open', 'practising', 'improving', 'resolved')),
  linked_assessment_id uuid references public.assessments(id) on delete set null,
  evidence_references jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. issue_examples (multiple supporting instances grouped under one issue)
create table if not exists public.issue_examples (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  assessment_id uuid references public.assessments(id) on delete set null,
  original_sentence text not null,
  corrected_sentence text not null,
  context text,
  rule_explanation text,
  self_corrected boolean not null default false,
  detected_date date not null,
  source_timestamp text,
  evidence_ref text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 8. vocabulary_entries (Activation and Precision banks)
create table if not exists public.vocabulary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  bank_type text not null check (bank_type in ('activation', 'precision')),
  expression text not null,
  meaning text not null,
  arabic_translation text,
  example text not null,
  context text not null,
  original_expression text,
  category_id uuid not null references public.categories(id) on delete restrict,
  source_issue_id uuid references public.issues(id) on delete set null,
  date_added date not null default current_date,
  practice_status text not null default 'new' check (
    practice_status in ('new', 'learning', 'practising', 'active')
  ),
  issue_reason text check (issue_reason in ('lack_of_knowledge', 'retrieval_difficulty', 'incorrect_choice', 'unnatural_collocation')),
  spontaneous_use_verified boolean not null default false,
  spontaneous_use_date date,
  spontaneous_use_context text,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  -- Rule: an expression can only be Active after verified spontaneous use
  constraint active_requires_spontaneous_use check (
    practice_status <> 'active' or spontaneous_use_verified = true
  )
);

-- 9. recommendations (linked to verified issues; 3 to 5 active priorities, capped at 5 in app logic)
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  title text not null,
  identified_problem text not null,
  evidence text not null,
  explanation text not null,
  targeted_exercise text not null,
  speaking_exercise text not null,
  success_criteria text not null,
  verification_date date,
  result text,
  status text not null default 'queued' check (
    status in ('active_priority', 'queued', 'verified_pass', 'verified_needs_more', 'archived')
  ),
  priority_rank integer,
  estimated_minutes_per_day integer not null default 7 check (estimated_minutes_per_day > 0 and estimated_minutes_per_day <= 60),
  frequency_score smallint not null default 3 check (frequency_score between 1 and 5),
  severity_score smallint not null default 3 check (severity_score between 1 and 5),
  persistence_score smallint not null default 3 check (persistence_score between 1 and 5),
  communication_impact_score smallint not null default 3 check (communication_impact_score between 1 and 5),
  professional_relevance_score smallint not null default 3 check (professional_relevance_score between 1 and 5),
  ease_of_improvement_score smallint not null default 3 check (ease_of_improvement_score between 1 and 5),
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 10. practice_sessions (20-minute daily structured sessions)
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  session_date date not null default current_date,
  recommendation_id uuid not null references public.recommendations(id) on delete cascade,
  duration_minutes integer not null default 20 check (duration_minutes > 0),
  review_completed boolean not null default false,
  targeted_exercise_completed boolean not null default false,
  spontaneous_speaking_completed boolean not null default false,
  verification_completed boolean not null default false,
  notes text,
  self_rating smallint check (self_rating between 1 and 5),
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. verification_results (reassessment outcomes tied to recommendations/issues)
create table if not exists public.verification_results (
  id uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  assessment_id uuid references public.assessments(id) on delete set null,
  verification_date date not null default current_date,
  outcome text not null check (outcome in ('passed', 'improved_not_passed', 'no_change', 'regressed')),
  observed_numerator numeric,
  observed_denominator numeric,
  observed_value numeric,
  unit text,
  evidence_note text not null,
  next_action text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 12. audit_logs (immutable trail for manual edits, approvals, and benchmark updates)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  actor text not null default 'user',
  entity_type text not null,
  entity_id text not null,
  action text not null,
  reason text,
  previous_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- Indexes for query performance
create index if not exists idx_benchmarks_category on public.benchmarks(category_id);
create index if not exists idx_benchmarks_metric_active on public.benchmarks(metric_key, is_active);
create index if not exists idx_assessments_date on public.assessments(assessment_date desc);
create index if not exists idx_assessment_runs_assessment on public.assessment_runs(assessment_id);
create index if not exists idx_measurements_assessment on public.measurements(assessment_id);
create index if not exists idx_measurements_category on public.measurements(category_id);
create index if not exists idx_measurements_metric on public.measurements(metric_key);
create index if not exists idx_issues_category_status on public.issues(category_id, status);
create index if not exists idx_issues_priority on public.issues(priority);
create index if not exists idx_issues_dates on public.issues(first_detected_date, last_detected_date);
create index if not exists idx_issue_examples_issue on public.issue_examples(issue_id);
create index if not exists idx_vocabulary_bank_status on public.vocabulary_entries(bank_type, practice_status);
create index if not exists idx_vocabulary_category on public.vocabulary_entries(category_id);
create index if not exists idx_recommendations_status on public.recommendations(status, priority_rank);
create index if not exists idx_practice_sessions_date on public.practice_sessions(session_date desc);
create index if not exists idx_verification_results_rec on public.verification_results(recommendation_id);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

-- Triggers
drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at before update on public.categories
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_benchmarks_updated_at on public.benchmarks;
create trigger trg_benchmarks_updated_at before update on public.benchmarks
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_assessments_updated_at on public.assessments;
create trigger trg_assessments_updated_at before update on public.assessments
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_assessment_runs_immutable on public.assessment_runs;
create trigger trg_assessment_runs_immutable before update on public.assessment_runs
  for each row execute function public.prevent_immutable_run_mutation();

drop trigger if exists trg_measurements_updated_at on public.measurements;
create trigger trg_measurements_updated_at before update on public.measurements
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_issues_updated_at on public.issues;
create trigger trg_issues_updated_at before update on public.issues
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_vocabulary_updated_at on public.vocabulary_entries;
create trigger trg_vocabulary_updated_at before update on public.vocabulary_entries
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_recommendations_updated_at on public.recommendations;
create trigger trg_recommendations_updated_at before update on public.recommendations
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_practice_sessions_updated_at on public.practice_sessions;
create trigger trg_practice_sessions_updated_at before update on public.practice_sessions
  for each row execute function public.handle_updated_at();

-- Row Level Security (RLS) scaffolding for Supabase Auth
alter table public.categories enable row level security;
alter table public.benchmarks enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_runs enable row level security;
alter table public.measurements enable row level security;
alter table public.issues enable row level security;
alter table public.issue_examples enable row level security;
alter table public.vocabulary_entries enable row level security;
alter table public.recommendations enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.verification_results enable row level security;
alter table public.audit_logs enable row level security;

-- Reference data readable by authenticated users
create policy "categories_read_all" on public.categories for select using (true);
create policy "benchmarks_read_all" on public.benchmarks for select using (true);
create policy "benchmarks_write_authenticated" on public.benchmarks for insert
  to authenticated with check (true);

-- Owner-scoped policies
create policy "assessments_owner_all" on public.assessments for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "assessment_runs_owner_read_insert" on public.assessment_runs for select
  to authenticated using (
    exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid())
  );
create policy "assessment_runs_owner_insert" on public.assessment_runs for insert
  to authenticated with check (
    exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid())
  );

create policy "measurements_owner_all" on public.measurements for all
  to authenticated using (
    exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.assessments a where a.id = assessment_id and a.user_id = auth.uid())
  );

create policy "issues_owner_all" on public.issues for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "issue_examples_owner_all" on public.issue_examples for all
  to authenticated using (
    exists (select 1 from public.issues i where i.id = issue_id and i.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.issues i where i.id = issue_id and i.user_id = auth.uid())
  );

create policy "vocabulary_owner_all" on public.vocabulary_entries for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "recommendations_owner_all" on public.recommendations for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "practice_sessions_owner_all" on public.practice_sessions for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "verification_results_owner_all" on public.verification_results for all
  to authenticated using (
    exists (select 1 from public.recommendations r where r.id = recommendation_id and r.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.recommendations r where r.id = recommendation_id and r.user_id = auth.uid())
  );

create policy "audit_logs_owner_read" on public.audit_logs for select
  to authenticated using (auth.uid() = user_id or user_id is null);
create policy "audit_logs_owner_insert" on public.audit_logs for insert
  to authenticated with check (auth.uid() = user_id or user_id is null);
