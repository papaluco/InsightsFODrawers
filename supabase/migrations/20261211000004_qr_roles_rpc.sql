-- Query Reports prototype: SELECT-only role, the single query function, and small service RPCs (plan 3.1, 3.2).
--
-- Brief, Query safety layer 1 ("read-only login"): qr_reader can only SELECT the qr_demo mirror tables. Blocked tables
-- are not mirrored; the blocked column NF_User.Password is left out of the column grant (the prototype's DENY).
-- Layers 2–4 run in the browser engine in the prototype (feature-notes: production gap). The checks below are
-- defense in depth only.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'qr_reader') then
    create role qr_reader nologin;
  end if;
end $$;

grant qr_reader to postgres;                         -- lets postgres hand function ownership to qr_reader
grant usage on schema qr_demo to qr_reader;
revoke all on schema qr_demo from public;
revoke all on schema qr_app from public;
revoke execute on all functions in schema qr_demo from public;
revoke execute on all functions in schema qr_app from public;

do $$
declare
  t record;
  v_cols text;
begin
  for t in select tablename from pg_tables where schemaname = 'qr_demo' loop
    if t.tablename = 'NF_User' then
      select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
      from information_schema.columns
      where table_schema = 'qr_demo' and table_name = 'NF_User' and column_name <> 'Password';
      execute format('grant select (%s) on qr_demo."NF_User" to qr_reader', v_cols);
    else
      execute format('grant select on qr_demo.%I to qr_reader', t.tablename);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- public.qr_run_query: the only way the browser reaches qr_demo.
-- Runs as qr_reader (owner, SECURITY DEFINER). Returns ordered columns, rows (one JSON object per row),
-- rowCount, truncated (more rows than the limit) and durationMs.
--
-- Timeout: a SET statement_timeout inside a function does not time the statement that called it, so the timeout
-- comes from the API role's own statement_timeout (Supabase anon: 3 s, authenticated: 8 s).
-- Row limit: 10,000 placeholder for "the system-defined row limit" (plan 3.2).
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_run_query(p_sql text, p_row_limit integer default 10000)
returns jsonb
language plpgsql
security definer
set search_path = qr_demo, pg_temp
as $fn$
declare
  v_sql   text := btrim(coalesce(p_sql, ''));
  v_limit integer := least(greatest(coalesce(p_row_limit, 10000), 1), 10000);
  v_start timestamptz := clock_timestamp();
  v_count integer;
  v_cols  jsonb;
  v_list  text;
  v_rows  json;
  v_tmp   text := 'qr_result_' || replace(gen_random_uuid()::text, '-', '');   -- one temp table per call, dropped on commit
begin
  v_sql := regexp_replace(v_sql, ';\s*$', '');
  if regexp_replace(v_sql, '''([^'']|'''')*''', '', 'g') ~ ';' then
    raise exception 'Only one statement is allowed.' using errcode = 'P0001', hint = 'QR001';
  end if;
  if v_sql !~* '^\s*(select|with)\s' then
    raise exception 'Only SELECT queries are allowed.' using errcode = 'P0001', hint = 'QR002';
  end if;

  execute format(
    'create temp table %I on commit drop as select row_number() over () as "__qr_rn", q.* from (%s) as q limit %s',
    v_tmp, v_sql, v_limit + 1);
  get diagnostics v_count = row_count;

  select jsonb_agg(jsonb_build_object('name', attname, 'type', format_type(atttypid, atttypmod)) order by attnum),
         string_agg(quote_ident(attname), ', ' order by attnum)
    into v_cols, v_list
  from pg_attribute
  where attrelid = ('pg_temp.' || quote_ident(v_tmp))::regclass and attnum > 1 and not attisdropped;

  execute format(
    'select coalesce(json_agg(row_to_json(t)), ''[]''::json) from (select %s from pg_temp.%I order by "__qr_rn" limit %s) t',
    v_list, v_tmp, v_limit)
    into v_rows;

  return jsonb_build_object(
    'columns', coalesce(v_cols, '[]'::jsonb),
    'rows', v_rows::jsonb,
    'rowCount', least(v_count, v_limit),
    'truncated', v_count > v_limit,
    'rowLimit', v_limit,
    'durationMs', round(extract(epoch from clock_timestamp() - v_start) * 1000));
end
$fn$;

-- The new owner needs CREATE on the schema only at the moment ownership changes.
grant create on schema public to qr_reader;
alter function public.qr_run_query(text, integer) owner to qr_reader;
revoke create on schema public from qr_reader;
revoke execute on function public.qr_run_query(text, integer) from public;
grant execute on function public.qr_run_query(text, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Service RPCs (owned by postgres). qr_app is not exposed through PostgREST; these are the browser's door to it
-- in Prompt 1. Prompt 2 adds the saved-object RPCs.
-- ---------------------------------------------------------------------------------------------

-- Data Dictionary for the engine: mirrored tables, their columns, relationships among them, and all overrides.
create or replace function public.qr_get_dictionary(p_database text default 'System')
returns jsonb
language sql
stable
security definer
set search_path = qr_app, pg_temp
as $fn$
  select jsonb_build_object(
    'database', p_database,
    'tables', coalesce((select jsonb_agg(to_jsonb(t) order by t.table_name) from qr_app.dd_table t
                        where t.database = p_database and t.mirrored), '[]'::jsonb),
    'columns', coalesce((select jsonb_agg(to_jsonb(c) order by c.table_name, c.ordinal) from qr_app.dd_column c
                         join qr_app.dd_table t using (database, schema_name, table_name)
                         where c.database = p_database and t.mirrored), '[]'::jsonb),
    'relationships', coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from qr_app.dd_relationship r
                               where r.database = p_database
                                 and exists (select 1 from qr_app.dd_table t where t.mirrored
                                             and 'dbo.' || t.table_name = r.child)
                                 and exists (select 1 from qr_app.dd_table t where t.mirrored
                                             and 'dbo.' || t.table_name = r.parent)), '[]'::jsonb),
    'overrides', coalesce((select jsonb_agg(to_jsonb(o) order by o.id) from qr_app.dd_override o
                           where o.database = p_database), '[]'::jsonb),
    'calendars', coalesce((select jsonb_agg(to_jsonb(k) order by k.region_id) from qr_app.district_calendar k), '[]'::jsonb)
  )
$fn$;

create or replace function public.qr_get_queriosity_settings()
returns jsonb
language sql
stable
security definer
set search_path = qr_app, pg_temp
as $fn$
  select coalesce(jsonb_agg(to_jsonb(s) order by s.region_id), '[]'::jsonb) from qr_app.queriosity_settings s
$fn$;

-- Writes one district's switches. Who may call it (CyberSoft roles) is checked in access.ts (prototype: no auth).
create or replace function public.qr_set_queriosity_settings(
  p_region_id integer, p_show_queriosity boolean, p_chart_view boolean, p_pivot_view boolean, p_user_id integer)
returns jsonb
language plpgsql
security definer
set search_path = qr_app, pg_temp
as $fn$
declare
  v_before jsonb;
  v_after  jsonb;
begin
  select to_jsonb(s) into v_before from qr_app.queriosity_settings s where s.region_id = p_region_id;
  insert into qr_app.queriosity_settings as s (region_id, show_queriosity, chart_view, pivot_view, updated_by, updated_on)
  values (p_region_id, p_show_queriosity, p_chart_view, p_pivot_view, p_user_id, now())
  on conflict (region_id) do update
    set show_queriosity = excluded.show_queriosity, chart_view = excluded.chart_view, pivot_view = excluded.pivot_view,
        updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  select to_jsonb(s) into v_after from qr_app.queriosity_settings s where s.region_id = p_region_id;
  insert into qr_app.audit_log (entity_type, entity_id, action, actor_user_id, changes)
  values ('setting', 'queriosity:' || p_region_id, 'Edit', p_user_id,
          jsonb_build_array(jsonb_build_object('before', v_before, 'after', v_after)));
  return v_after;
end
$fn$;

-- Loader for reference data defined in the repo (dictionary seed, overrides, function catalog, smart parameters).
-- Upserts, so a reload refreshes rows in place. Called by scripts/qr-seed/loadReference.mjs with the anon key while
-- EXECUTE is granted for the load; it is revoked again afterwards.
create or replace function public.qr_load_reference(p_kind text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = qr_app, pg_temp
as $fn$
declare
  v_n integer;
begin
  if p_kind = 'dd_table' then
    insert into qr_app.dd_table select * from jsonb_populate_recordset(null::qr_app.dd_table, p_rows)
    on conflict (database, schema_name, table_name) do update set
      grp = excluded.grp, module = excluded.module, tenant_scope = excluded.tenant_scope,
      region_path = excluded.region_path, audience = excluded.audience, status = excluded.status,
      reason = excluded.reason, mirrored = excluded.mirrored, friendly_name = excluded.friendly_name,
      description = excluded.description;
  elsif p_kind = 'dd_column' then
    insert into qr_app.dd_column select * from jsonb_populate_recordset(null::qr_app.dd_column, p_rows)
    on conflict (database, schema_name, table_name, column_name) do update set
      ordinal = excluded.ordinal, data_type = excluded.data_type, max_length = excluded.max_length,
      nullable = excluded.nullable, primary_key = excluded.primary_key, visibility = excluded.visibility,
      resolve_table = excluded.resolve_table, resolve_column = excluded.resolve_column, reason = excluded.reason;
  elsif p_kind = 'dd_relationship' then
    insert into qr_app.dd_relationship (database, child, child_column, parent, parent_column, source)
    select x.database, x.child, x.child_column, x.parent, x.parent_column, x.source
    from jsonb_populate_recordset(null::qr_app.dd_relationship, p_rows) x
    where not exists (select 1 from qr_app.dd_relationship r
                      where r.database = x.database and r.child = x.child and r.child_column = x.child_column
                        and r.parent = x.parent and r.parent_column = x.parent_column);
  elsif p_kind = 'dd_override' then
    insert into qr_app.dd_override (id, database, target, schema_name, table_name, column_name, changes, reason, pm_review_required, locked, set_by)
    select id, coalesce(database, 'System'), target, coalesce(schema_name, 'dbo'), table_name, column_name, changes, reason,
           coalesce(pm_review_required, true), coalesce(locked, true), coalesce(set_by, 'Prototype seed')
    from jsonb_populate_recordset(null::qr_app.dd_override, p_rows)
    on conflict (id) do update set target = excluded.target, schema_name = excluded.schema_name,
      table_name = excluded.table_name, column_name = excluded.column_name, changes = excluded.changes,
      reason = excluded.reason, pm_review_required = excluded.pm_review_required, locked = excluded.locked;
  elsif p_kind = 'function_catalog' then
    insert into qr_app.function_catalog select * from jsonb_populate_recordset(null::qr_app.function_catalog, p_rows)
    on conflict (name) do update set category = excluded.category, args = excluded.args,
      return_type = excluded.return_type, description = excluded.description, example = excluded.example,
      pg_template = excluded.pg_template;
  elsif p_kind = 'smart_parameter' then
    insert into qr_app.smart_parameter select * from jsonb_populate_recordset(null::qr_app.smart_parameter, p_rows)
    on conflict (id) do update set name = excluded.name, meaning = excluded.meaning,
      resolves_to = excluded.resolves_to, depends_on = excluded.depends_on, active = excluded.active;
  elsif p_kind = 'dd_scan' then
    insert into qr_app.dd_scan select * from jsonb_populate_recordset(null::qr_app.dd_scan, p_rows)
    on conflict (database) do update set last_scan = excluded.last_scan;
  else
    raise exception 'Unknown reference kind %', p_kind;
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end
$fn$;

revoke execute on function public.qr_get_dictionary(text), public.qr_get_queriosity_settings(),
  public.qr_set_queriosity_settings(integer, boolean, boolean, boolean, integer),
  public.qr_load_reference(text, jsonb) from public;
grant execute on function public.qr_get_dictionary(text), public.qr_get_queriosity_settings(),
  public.qr_set_queriosity_settings(integer, boolean, boolean, boolean, integer)
  to anon, authenticated;
-- qr_load_reference stays revoked; the loader script grants it for the duration of a load.
