create extension if not exists "pgcrypto";

create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  overview text,
  minutes integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references courses(id) on delete cascade,
  title text not null,
  url text,
  overview text,
  scheduled_date date not null,
  original_date date not null,
  minutes integer not null default 30,
  actual_minutes integer not null default 0,
  status text not null default 'not-started' check (status in ('not-started', 'in-progress', 'complete')),
  move_count integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('course', 'learningPath', 'module', 'task')),
  target_id uuid not null,
  resource_type text not null check (resource_type in ('text', 'link')),
  value text not null,
  created_at timestamptz not null default now()
);

create table if not exists app_state (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists tasks_scheduled_date_idx on tasks(scheduled_date);
create index if not exists resources_target_idx on resources(target_type, target_id);
