-- Query Reports prototype: qr_app holds saved objects, the Data Dictionary, the run log and settings (plan 3.6).
-- Brief: "Saved object definitions (draft)". Settings are stored; Visual and widget SQL is generated, never stored.
-- Every saved object has an id, a version and a scope (Mine, District, Global, Template). No RLS (prototype rule).

create schema if not exists qr_app;

-- ---------------------------------------------------------------------------------------------
-- Saved objects
-- ---------------------------------------------------------------------------------------------
create table qr_app.query_report (
  id               text primary key,                     -- e.g. qr_0001
  version          integer not null default 1,
  name             text not null,
  description      text check (char_length(description) <= 250),
  product          text not null check (product in ('SchoolCafe', 'Insights', 'Global')),
  scope_level      text not null check (scope_level in ('Mine', 'District', 'Global', 'Template')),
  region_ids       integer[] not null default '{}',      -- District scope: one district; Global: chosen districts
  owner_user_id    integer not null,
  module           text not null check (module in ('System', 'DataExchange')),
  database         text not null default 'System',
  mode             text not null check (mode in ('Visual', 'SQL')),
  visual           jsonb,                                -- Visual-mode definition (fields point at dictionary entries)
  sql_text         text,                                 -- SQL mode only
  parameters       jsonb not null default '[]',
  views            jsonb not null default '[{"id":"v1","type":"table","name":"Table"}]',
  default_view_id  text not null default 'v1',
  pdf_template_id  text not null default 'district-default',
  template_origin  jsonb,                                -- { templateId, version } on a copy
  dependencies     jsonb not null default '{"tables":[],"columns":[]}',
  health           jsonb not null default '{"status":"Healthy","issues":[]}',
  created_by       integer not null,
  created_on       timestamptz not null default now(),
  updated_by       integer,
  updated_on       timestamptz,
  deleted_on       timestamptz,
  constraint query_report_mode_body check (
    (mode = 'Visual' and visual is not null) or (mode = 'SQL' and sql_text is not null)
  )
);
create index on qr_app.query_report using gin (region_ids);

create table qr_app.query_report_favorite (
  user_id    integer not null,
  report_id  text not null references qr_app.query_report (id) on delete cascade,
  created_on timestamptz not null default now(),
  primary key (user_id, report_id)
);

-- Templates are query reports with scope_level = 'Template'; this table tracks publishing.
create table qr_app.template (
  report_id        text primary key references qr_app.query_report (id) on delete cascade,
  status           text not null default 'Draft' check (status in ('Draft', 'Published')),
  published_version integer,
  published_by     integer,
  published_on     timestamptz
);

create table qr_app.template_version (
  report_id  text not null references qr_app.query_report (id) on delete cascade,
  version    integer not null,
  snapshot   jsonb not null,
  published_by integer not null,
  published_on timestamptz not null default now(),
  primary key (report_id, version)
);

create table qr_app.widget (
  id               text primary key,                     -- e.g. w_0001
  version          integer not null default 1,
  name             text not null,
  query_report_id  text not null references qr_app.query_report (id) on delete cascade,
  type             text not null check (type in ('card', 'bar', 'line', 'table', 'pivot', 'map')),
  mapping          jsonb not null,
  filters          jsonb not null default '[]',
  sort             jsonb not null default '[]',
  top              integer,
  drill            jsonb not null default '{"mode":"rows","path":[],"target":null}',
  format           jsonb not null default '{}',
  created_by       integer not null,
  created_on       timestamptz not null default now(),
  updated_by       integer,
  updated_on       timestamptz
);

create table qr_app.dashboard (
  id               text primary key,                     -- e.g. d_0001
  version          integer not null default 1,
  name             text not null,
  product          text not null check (product in ('SchoolCafe', 'Insights', 'Global')),
  scope_level      text not null check (scope_level in ('Mine', 'District', 'Global', 'Template')),
  region_ids       integer[] not null default '{}',
  owner_user_id    integer not null,
  module           text check (module in ('System', 'DataExchange')),
  filters          jsonb not null default '[]',
  layout           jsonb not null default '{"columns":12,"rows":[]}',
  refresh          jsonb not null default '{"autoMinutes":null,"cacheMinutes":5}',
  pdf              jsonb not null default '{"templateId":"cybersoft-default","orientation":"landscape"}',
  template_origin  jsonb,
  created_by       integer not null,
  created_on       timestamptz not null default now(),
  updated_by       integer,
  updated_on       timestamptz,
  deleted_on       timestamptz
);

-- Distribute drawer (brief screen 7). The FTP password is never stored.
create table qr_app.distribution (
  report_id        text primary key references qr_app.query_report (id) on delete cascade,
  enabled          boolean not null default false,
  include_headers  boolean not null default true,
  custom_file_name text,
  format           text not null default 'CSV',          -- CSV, TAB-DELIMITED, PIPED-DELIMITED, PDF, EXCEL
  threshold        integer,
  email            jsonb,                                -- { userIds, roleIds, externalEmails }
  inbox            jsonb,                                -- { userIds, roleIds }
  ftp              jsonb,                                -- { host, port, folder, type, username } — no password
  updated_by       integer,
  updated_on       timestamptz
);

create table qr_app.schedule (
  report_id   text primary key references qr_app.query_report (id) on delete cascade,
  enabled     boolean not null default false,
  kind        text not null default 'Recurring' check (kind in ('Once', 'Recurring')),
  start_date  date,
  end_date    date,
  days        text[] not null default '{}',              -- Mon..Sun
  time_local  time,                                      -- in the district's time zone
  next_run    timestamptz,
  updated_by  integer,
  updated_on  timestamptz
);

-- ---------------------------------------------------------------------------------------------
-- Runs, exports, audit
-- ---------------------------------------------------------------------------------------------
create table qr_app.run_log (
  id            bigint generated always as identity primary key,
  report_id     text references qr_app.query_report (id) on delete set null,
  widget_id     text,
  dashboard_id  text,
  user_id       integer,                                  -- null = System (schedules)
  region_ids    integer[] not null default '{}',
  trigger       text not null check (trigger in ('Manual', 'Preview', 'Scheduled', 'Distribute Now', 'Email Now', 'Full download')),
  status        text not null check (status in ('Success', 'Failed', 'Cancelled', 'Blocked')),
  started_on    timestamptz not null default now(),
  finished_on   timestamptz,
  row_count     integer,
  truncated     boolean not null default false,
  duration_ms   integer,
  sql_display   text,                                     -- T-SQL as the user saw it
  sql_executed  text,                                     -- Postgres actually run (prototype disclosure)
  error         text,
  contains_pii  boolean not null default false,           -- every PII export is logged (decision 61)
  file_ref      text
);
create index on qr_app.run_log (report_id, started_on desc);

create table qr_app.export_job (
  id           bigint generated always as identity primary key,
  report_id    text references qr_app.query_report (id) on delete set null,
  user_id      integer not null,
  format       text not null,
  status       text not null default 'Queued' check (status in ('Queued', 'Running', 'Ready', 'Failed')),
  requested_on timestamptz not null default now(),
  ready_on     timestamptz,
  file_url     text,
  run_log_id   bigint references qr_app.run_log (id)
);

create table qr_app.inbox_message (
  id         bigint generated always as identity primary key,
  user_id    integer not null,
  subject    text not null,
  body       text,
  link       text,
  created_on timestamptz not null default now(),
  read_on    timestamptz
);

create table qr_app.audit_log (
  id          bigint generated always as identity primary key,
  entity_type text not null,                              -- query_report, template, dashboard, widget, dictionary, setting
  entity_id   text not null,
  action      text not null check (action in ('Add', 'Edit', 'Delete', 'Publish', 'Unpublish', 'Approve', 'Block')),
  actor_user_id integer,
  at          timestamptz not null default now(),
  changes     jsonb                                       -- [{ field, before, after }]
);
create index on qr_app.audit_log (entity_type, entity_id, at desc);

-- ---------------------------------------------------------------------------------------------
-- Data Dictionary (brief: Data Dictionary, A1–A3). The seed loads unchanged; overrides win over it.
-- ---------------------------------------------------------------------------------------------
create table qr_app.dd_table (
  database      text not null default 'System',
  schema_name   text not null,
  table_name    text not null,
  grp           text,                                     -- seed "group" (name-based)
  module        text check (module in ('System', 'DataExchange')),
  tenant_scope  text not null,                            -- Regional, Chained, Global, Needs review, Blocked
  region_path   text[],
  audience      text not null,                            -- District + Support, Support only, None
  status        text not null,                            -- seed: suggested (counts as Approved in the prototype)
  reason        text,
  mirrored      boolean not null default false,
  friendly_name text,
  description   text,
  primary key (database, schema_name, table_name)
);

create table qr_app.dd_column (
  database      text not null default 'System',
  schema_name   text not null,
  table_name    text not null,
  column_name   text not null,
  ordinal       integer not null,
  data_type     text not null,
  max_length    integer,
  nullable      boolean not null,
  primary_key   boolean not null,
  visibility    text not null,                            -- Visible, Hidden, PII, ResolveToName, Blocked
  resolve_table text,
  resolve_column text,
  reason        text,
  primary key (database, schema_name, table_name, column_name)
);

create table qr_app.dd_relationship (
  id            bigint generated always as identity primary key,
  database      text not null default 'System',
  child         text not null,
  child_column  text not null,
  parent        text not null,
  parent_column text not null,
  source        text not null                             -- foreignKey, suggested, manual
);

-- Hand-set values that win over the seed (A2 "Override rule"). Prototype overrides carry pm_review_required.
create table qr_app.dd_override (
  id                 text primary key,                    -- stable id from dictionaryOverrides.json
  database           text not null default 'System',
  target             text not null check (target in ('table', 'column', 'relationship')),
  schema_name        text not null default 'dbo',
  table_name         text not null,
  column_name        text,
  changes            jsonb not null,                      -- e.g. {"visibility":"Visible","friendlyName":"Run started","meaning":"Date"}
  reason             text not null,
  pm_review_required boolean not null default true,
  locked             boolean not null default true,       -- keep over automatic rules
  set_by             text not null default 'Prototype seed',
  set_on             timestamptz not null default now()
);

create table qr_app.dd_review_item (
  id          bigint generated always as identity primary key,
  database    text not null default 'System',
  kind        text not null check (kind in ('New table', 'New column', 'Changed column', 'Dropped column', 'Dropped table')),
  table_name  text not null,
  column_name text,
  detail      text,
  found_on    timestamptz not null default now(),
  resolved_on timestamptz
);

create table qr_app.dd_scan (
  database   text primary key,
  last_scan  timestamptz not null
);

create table qr_app.function_catalog (
  name        text primary key,                           -- T-SQL name, e.g. DATEADD
  category    text not null check (category in ('Text', 'Date and time', 'Math', 'Conversion', 'Logical', 'Blanks')),
  args        jsonb not null,                             -- [{ name, type }]
  return_type text not null,
  description text not null,
  example     text not null,
  pg_template text not null                               -- prototype addition: Postgres form
);

create table qr_app.smart_parameter (
  id          text primary key,                           -- e.g. LastWeek
  name        text not null,
  meaning     text not null,                              -- Date, Site, Site type, District, Vendor
  resolves_to text not null,                              -- rule description (engine/smartParameters.ts implements it)
  depends_on  text,
  active      boolean not null default true
);

-- ---------------------------------------------------------------------------------------------
-- PDF, Queriosity settings, notify lists, calendars, map
-- ---------------------------------------------------------------------------------------------
create table qr_app.pdf_template (
  id           text primary key,                          -- cybersoft-default
  html         text not null,
  placeholders text[] not null,
  updated_by   integer,
  updated_on   timestamptz
);

-- Settings → System Settings → Reports (district admins). Brief A7.
create table qr_app.pdf_template_value (
  region_id  integer primary key,
  title      text not null default '',
  subtitle   text not null default '',
  updated_by integer,
  updated_on timestamptz
);

-- Settings → System Settings → Queriosity (CyberSoft roles), decision 97. Off by default.
create table qr_app.queriosity_settings (
  region_id       integer primary key,
  show_queriosity boolean not null default false,
  chart_view      boolean not null default false,
  pivot_view      boolean not null default false,
  updated_by      integer,
  updated_on      timestamptz
);

create table qr_app.notify_list (
  area     text primary key,                              -- e.g. 'dictionary:DataExchange', 'health'
  user_ids integer[] not null default '{}'
);

create table qr_app.district_calendar (
  region_id    integer primary key,
  time_zone    text not null,                             -- IANA, e.g. America/Chicago
  school_years jsonb not null                             -- [{ "label": "SY 2026–27", "start": "2026-08-12", "end": "2027-05-27" }]
);

-- Prototype stand-in for ZIP coordinates (map widget, plan 9.2).
create table qr_app.zip_location (
  zip       text primary key,
  city      text not null,
  state_cd  char(2) not null,
  latitude  numeric(8,4) not null,
  longitude numeric(8,4) not null
);
