-- Company Sprint Simulator: Initial PostgreSQL / Supabase Schema

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  user_type text not null check (user_type in ('student', 'mentor')),
  github_username text not null,
  college text not null default '',
  graduation_year int not null default 2027,
  created_at timestamptz not null default now()
);

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null,
  mentor_id uuid references users(id),
  github_repo_url text not null,
  current_phase int not null default 1 check (current_phase between 1 and 10),
  current_sprint int not null default 1 check (current_sprint between 1 and 100),
  min_seats int not null default 14,
  max_seats int not null default 14,
  created_at timestamptz not null default now()
);

create table if not exists group_memberships (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  phase_number int not null check (phase_number between 1 and 10),
  role_id text not null check (role_id in (
    'ba', 'po', 'ui_ux', 'designer', 'scrum_master', 'frontend', 'backend',
    'data_eng', 'security', 'test_lead', 'manual_qa', 'auto_qa', 'devops', 'prod_ops'
  )),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id, phase_number)
);

-- Enforce unique role rotation per student across Phases 1-9
create unique index if not exists idx_unique_role_phases_1_to_9
  on group_memberships (group_id, user_id, role_id)
  where phase_number <= 9;

create table if not exists sprints (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  phase_number int not null check (phase_number between 1 and 10),
  sprint_number int not null check (sprint_number between 1 and 100),
  status text not null check (status in ('active', 'closed')),
  start_date date not null,
  end_date date not null,
  goal text not null,
  unique (group_id, sprint_number)
);

create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  sprint_id uuid not null references sprints(id) on delete cascade,
  story_key text not null,
  title text not null,
  description text not null,
  acceptance_criteria jsonb not null default '[]'::jsonb,
  status text not null check (status in (
    'backlog', 'ready_for_design', 'in_sprint',
    'ready_for_release', 'deployed', 'sprint_done'
  )),
  priority text not null check (priority in ('P0', 'P1', 'P2'))
);

create table if not exists subtasks (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references stories(id) on delete cascade,
  role_id text not null,
  title text not null,
  assignee_id uuid references users(id),
  status text not null check (status in ('todo', 'in_progress', 'peer_review', 'done', 'bug_rework')),
  is_fallback_simulated boolean not null default false,
  rework_count int not null default 0,
  pr_url text,
  ci_status text not null default 'pending' check (ci_status in ('pending', 'passed', 'failed', 'not_required')),
  peer_reviewed_by uuid references users(id)
);

create table if not exists subtask_artifacts (
  id uuid primary key default gen_random_uuid(),
  subtask_id uuid not null references subtasks(id) on delete cascade,
  submitted_by uuid not null references users(id),
  artifact_type text not null,
  payload_json jsonb not null default '{}'::jsonb,
  ci_status text not null default 'not_required',
  created_at timestamptz not null default now()
);

create table if not exists standups (
  id uuid primary key default gen_random_uuid(),
  sprint_id uuid not null references sprints(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role_id text not null,
  yesterday text not null,
  today text not null,
  blocker text not null default 'None',
  created_at timestamptz not null default now()
);

alter table groups enable row level security;
alter table group_memberships enable row level security;
alter table sprints enable row level security;
alter table stories enable row level security;
alter table subtasks enable row level security;
alter table subtask_artifacts enable row level security;
alter table standups enable row level security;
