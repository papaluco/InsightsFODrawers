-- Query Reports prototype, Prompt 4: Admin (brief "Screens: Admin" A1-A7, "Report health").
-- Every qr_admin_* function checks the caller's persona in the database (qr_app.require_admin), so the UI is not the only gate.
-- Applied through the connector as version 20261219100000 (name qr_admin). The repo file keeps the same intent; where it differs in small details
-- (the run log's count, the users alias) the applied database is the reference. Non-destructive migration (no DELETE/TRUNCATE statements at migration level; row deletes live inside functions).
-- PROTOTYPE AUTH as in the earlier migrations: the context { persona, userId, regionId, at } comes from the caller.

-- ---------------------------------------------------------------------------------------------
-- Personas: Edit for the District Editor (Prompt 4 item 34) and SC Admin access
-- ---------------------------------------------------------------------------------------------
alter table qr_app.persona add column if not exists admin_tabs text[] not null default '{}';
alter table qr_app.persona add column if not exists dictionary_access text not null default 'none';

update qr_app.persona set can_edit = true where id = 'district-editor';
update qr_app.persona set admin_tabs = array['dictionary','health','templates','run-log','global-dashboards'], dictionary_access = 'read' where id = 'customer-support';
update qr_app.persona set admin_tabs = array['dictionary','health','smart-parameters','pdf-template','run-log','global-dashboards'], dictionary_access = 'all' where id = 'platform-admin';
update qr_app.persona set admin_tabs = array['dictionary','health'], dictionary_access = 'DataExchange' where id = 'module-pm';

alter table qr_app.dd_table add column if not exists reviewed_by integer;
alter table qr_app.dd_table add column if not exists reviewed_on timestamptz;
alter table qr_app.query_report add column if not exists turned_off boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Helpers (not exposed)
-- ---------------------------------------------------------------------------------------------
create or replace function qr_app.require_admin(p_ctx jsonb, p_tab text) returns qr_app.persona
language plpgsql stable as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx);
begin
  if p.kind <> 'cybersoft' or not (p_tab = any (p.admin_tabs)) then
    perform qr_app.fail('QR403', 'SC Admin is for CyberSoft roles with access to this area.');
  end if;
  return p;
end $$;

create or replace function qr_app.table_module(p_table text) returns text
language sql immutable as $$ select case when upper(p_table) like 'DE\_%' then 'DataExchange' else 'System' end $$;

create or replace function qr_app.notify_users(p_users integer[], p_subject text, p_body text, p_link text, p_at timestamptz) returns void
language plpgsql as $$
begin
  insert into qr_app.inbox_message (user_id, subject, body, link, created_on)
  select distinct u, p_subject, p_body, p_link, p_at from unnest(coalesce(p_users, '{}')) as u where u is not null;
end $$;

-- Reports, templates and widgets-by-report that use a table or column (the dependency index: dependencies.tables / .columns).
create or replace function qr_app.admin_impact(p_targets jsonb) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'kind', case when r.scope_level = 'Template' then 'Template' else 'Report' end, 'mode', r.mode,
    'module', r.module, 'ownerUserId', r.owner_user_id, 'ownerName', qr_app.user_name(r.owner_user_id), 'regionIds', to_jsonb(r.region_ids),
    'health', r.health->>'status',
    'scheduled', coalesce((select s.enabled from qr_app.schedule s where s.report_id = r.id), false),
    'distributed', coalesce((select d.enabled from qr_app.distribution d where d.report_id = r.id), false),
    'uses', (select coalesce(jsonb_agg(distinct t->>'table' || coalesce('.' || nullif(t->>'column', ''), '')), '[]'::jsonb)
             from jsonb_array_elements(p_targets) t
             where exists (select 1 from jsonb_array_elements_text(r.dependencies->'tables') x where lower(x) = lower('dbo.' || (t->>'table')) and coalesce(t->>'column', '') = '')
                or exists (select 1 from jsonb_array_elements_text(r.dependencies->'columns') x where lower(x) = lower('dbo.' || (t->>'table') || '.' || (t->>'column'))))
  ) order by r.name), '[]'::jsonb)
  from qr_app.query_report r
  where r.deleted_on is null
    and exists (select 1 from jsonb_array_elements(p_targets) t
                where exists (select 1 from jsonb_array_elements_text(r.dependencies->'tables') x where lower(x) = lower('dbo.' || (t->>'table')) and coalesce(t->>'column', '') = '')
                   or exists (select 1 from jsonb_array_elements_text(r.dependencies->'columns') x where lower(x) = lower('dbo.' || (t->>'table') || '.' || (t->>'column'))))
$$;

-- ---------------------------------------------------------------------------------------------
-- A1-A3: Data Dictionary
-- ---------------------------------------------------------------------------------------------
-- The dictionary the engine loads gains the smart parameters switched off (A6: "hidden from users when off").
create or replace function public.qr_get_dictionary(p_database text default 'System') returns jsonb
language sql stable security definer set search_path = qr_app, pg_temp as $$
  select jsonb_build_object(
    'database', p_database,
    'tables', coalesce((select jsonb_agg(to_jsonb(t) order by t.table_name) from qr_app.dd_table t where t.database = p_database and t.mirrored), '[]'::jsonb),
    'columns', coalesce((select jsonb_agg(to_jsonb(c) order by c.table_name, c.ordinal) from qr_app.dd_column c
                         join qr_app.dd_table t using (database, schema_name, table_name) where c.database = p_database and t.mirrored), '[]'::jsonb),
    'relationships', coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from qr_app.dd_relationship r
                               where r.database = p_database
                                 and exists (select 1 from qr_app.dd_table t where t.mirrored and 'dbo.' || t.table_name = r.child)
                                 and exists (select 1 from qr_app.dd_table t where t.mirrored and 'dbo.' || t.table_name = r.parent)), '[]'::jsonb),
    'overrides', coalesce((select jsonb_agg(to_jsonb(o) order by o.id) from qr_app.dd_override o where o.database = p_database), '[]'::jsonb),
    'calendars', coalesce((select jsonb_agg(to_jsonb(k) order by k.region_id) from qr_app.district_calendar k), '[]'::jsonb),
    'inactive_smart', coalesce((select jsonb_agg(s.id) from qr_app.smart_parameter s where not s.active), '[]'::jsonb)
  )
$$;

-- Who reviewed each table, and the review queue (new or changed schema found by the scan, plus tables still Suggested).
create or replace function public.qr_admin_dictionary_overview(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary');
begin
  return jsonb_build_object(
    'access', p.dictionary_access,
    'lastScan', (select last_scan from qr_app.dd_scan where database = 'System'),
    'tables', coalesce((select jsonb_agg(jsonb_build_object('table', t.table_name, 'status', t.status, 'reviewedBy', qr_app.user_name(t.reviewed_by), 'reviewedOn', t.reviewed_on) order by t.table_name)
                        from qr_app.dd_table t where t.mirrored), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'table', i.table_name, 'column', i.column_name, 'detail', i.detail, 'foundOn', i.found_on,
                         'affected', qr_app.admin_impact(jsonb_build_array(jsonb_build_object('table', i.table_name, 'column', i.column_name)))) order by i.found_on desc, i.id)
                       from qr_app.dd_review_item i where i.resolved_on is null), '[]'::jsonb)
  );
end $$;

-- Which reports use a table or column (A2 "Used by" and the A3 impact check).
create or replace function public.qr_admin_impact(p_ctx jsonb, p_targets jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'dictionary');
  return qr_app.admin_impact(p_targets);
end $$;

-- Saves rules for one table: table-level changes and column-level changes become qr_app.dd_override rows (id admin:<table>[.<column>]),
-- which the engine merges on the next load (no redeploy). p_audit lists what changed in words for the history.
create or replace function public.qr_admin_save_rules(p_ctx jsonb, p_table text, p_table_changes jsonb, p_columns jsonb, p_audit jsonb, p_notify boolean default true) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary');
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  t qr_app.dd_table;
  c jsonb;
  v_targets jsonb := '[]'::jsonb;
  v_affected jsonb;
  v_owner integer[];
  v_list integer[];
begin
  select * into t from qr_app.dd_table where table_name = p_table and mirrored;
  if not found then perform qr_app.fail('QR404', 'Table not found in the dictionary.'); end if;
  if p.dictionary_access = 'read' or p.dictionary_access = 'none' or (p.dictionary_access = 'DataExchange' and qr_app.table_module(p_table) <> 'DataExchange') then
    perform qr_app.fail('QR403', 'The Data Dictionary is read-only for your role, or this table belongs to another module.');
  end if;

  if p_table_changes is not null and p_table_changes <> '{}'::jsonb then
    insert into qr_app.dd_override (id, database, target, schema_name, table_name, column_name, changes, reason, pm_review_required, locked, set_by, set_on)
    values ('admin:' || p_table, 'System', 'table', 'dbo', p_table, null, p_table_changes, 'Set in SC Admin', false, true, qr_app.user_name(u), v_at)
    on conflict (id) do update set changes = qr_app.dd_override.changes || excluded.changes, set_by = excluded.set_by, set_on = excluded.set_on;
    if p_table_changes ? 'tenantScope' or p_table_changes ? 'audience' or p_table_changes ? 'regionPath' then
      v_targets := v_targets || jsonb_build_array(jsonb_build_object('table', p_table, 'column', null));
    end if;
  end if;

  for c in select * from jsonb_array_elements(coalesce(p_columns, '[]'::jsonb)) loop
    insert into qr_app.dd_override (id, database, target, schema_name, table_name, column_name, changes, reason, pm_review_required, locked, set_by, set_on)
    values ('admin:' || p_table || '.' || (c->>'column'), 'System', 'column', 'dbo', p_table, c->>'column', c->'changes', 'Set in SC Admin', false, true, qr_app.user_name(u), v_at)
    on conflict (id) do update set changes = qr_app.dd_override.changes || excluded.changes, set_by = excluded.set_by, set_on = excluded.set_on;
    if (c->'changes') ? 'visibility' and (c->'changes'->>'visibility') in ('Hidden', 'Blocked', 'PII') then
      v_targets := v_targets || jsonb_build_array(jsonb_build_object('table', p_table, 'column', c->>'column'));
    end if;
  end loop;

  update qr_app.dd_table set reviewed_by = u, reviewed_on = v_at, status = case when status = 'changed' then 'approved' else status end where table_name = p_table;
  perform qr_app.audit('dictionary', p_table, 'Edit', u, v_at, coalesce(p_audit, '[]'::jsonb));

  v_affected := case when jsonb_array_length(v_targets) > 0 then qr_app.admin_impact(v_targets) else '[]'::jsonb end;
  if p_notify and jsonb_array_length(v_affected) > 0 then
    -- Confirm "notifies the affected owners" (A3), and the module's notify list.
    perform qr_app.notify_users(array(select distinct (x->>'ownerUserId')::integer from jsonb_array_elements(v_affected) x),
      'A Data Dictionary change affects a report you own',
      'A rule for ' || p_table || ' changed in SC Admin. Open Query Reports to check your reports; the nightly validation will update their health.',
      null, v_at);
    select user_ids into v_list from qr_app.notify_list where area = 'dictionary:' || qr_app.table_module(p_table);
    perform qr_app.notify_users(v_list, 'Data Dictionary change in ' || p_table,
      jsonb_array_length(v_affected) || ' report(s) use what changed.', null, v_at);
  end if;
  return jsonb_build_object('affected', v_affected);
end $$;

-- Approve or Block tables (single or several at once). A blocked table stays invisible to everyone.
create or replace function public.qr_admin_set_table_status(p_ctx jsonb, p_tables text[], p_status text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary');
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  n text;
  v_targets jsonb := '[]'::jsonb;
begin
  if p_status not in ('approved', 'blocked') then perform qr_app.fail('QR422', 'Status must be approved or blocked.'); end if;
  if p.dictionary_access in ('read', 'none') then perform qr_app.fail('QR403', 'The Data Dictionary is read-only for your role.'); end if;
  foreach n in array p_tables loop
    if p.dictionary_access = 'DataExchange' and qr_app.table_module(n) <> 'DataExchange' then
      perform qr_app.fail('QR403', n || ' belongs to another module.');
    end if;
    update qr_app.dd_table set status = p_status, reviewed_by = u, reviewed_on = v_at where table_name = n and mirrored;
    if p_status = 'blocked' then
      insert into qr_app.dd_override (id, database, target, schema_name, table_name, column_name, changes, reason, pm_review_required, locked, set_by, set_on)
      values ('admin:' || n, 'System', 'table', 'dbo', n, null, '{"tenantScope":"Blocked","audience":"None"}'::jsonb, 'Blocked in SC Admin', false, true, qr_app.user_name(u), v_at)
      on conflict (id) do update set changes = qr_app.dd_override.changes || excluded.changes, set_by = excluded.set_by, set_on = excluded.set_on;
      v_targets := v_targets || jsonb_build_array(jsonb_build_object('table', n, 'column', null));
    else
      update qr_app.dd_override set changes = changes - 'tenantScope' - 'audience' where id = 'admin:' || n and changes->>'tenantScope' = 'Blocked';
    end if;
    update qr_app.dd_review_item set resolved_on = v_at where table_name = n and column_name is null and resolved_on is null and p_status = 'approved';
    perform qr_app.audit('dictionary', n, case when p_status = 'blocked' then 'Block' else 'Approve' end, u, v_at, jsonb_build_array(jsonb_build_object('field', 'Status', 'after', p_status)));
  end loop;
  return jsonb_build_object('affected', case when jsonb_array_length(v_targets) > 0 then qr_app.admin_impact(v_targets) else '[]'::jsonb end);
end $$;

-- Resolves a review item (new column found by the scan): Approve it (adds it to the dictionary as Visible-by-default rules apply) or Dismiss.
create or replace function public.qr_admin_resolve_review_item(p_ctx jsonb, p_id bigint, p_action text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary');
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  i qr_app.dd_review_item;
  v_type text;
begin
  if p.dictionary_access in ('read', 'none') then perform qr_app.fail('QR403', 'The Data Dictionary is read-only for your role.'); end if;
  select * into i from qr_app.dd_review_item where id = p_id and resolved_on is null;
  if not found then perform qr_app.fail('QR404', 'Review item not found.'); end if;
  if p.dictionary_access = 'DataExchange' and qr_app.table_module(i.table_name) <> 'DataExchange' then perform qr_app.fail('QR403', 'This table belongs to another module.'); end if;
  if p_action = 'approve' and i.kind = 'New column' then
    select data_type into v_type from information_schema.columns where table_schema = 'qr_demo' and table_name = i.table_name and column_name = i.column_name;
    insert into qr_app.dd_column (database, schema_name, table_name, column_name, ordinal, data_type, nullable, primary_key, visibility, reason)
    select 'System', 'dbo', i.table_name, i.column_name, coalesce((select max(ordinal) from qr_app.dd_column where table_name = i.table_name), 0) + 1,
           case v_type when 'integer' then 'int' when 'timestamp without time zone' then 'datetime2' when 'timestamp with time zone' then 'datetime2' when 'boolean' then 'bit' else coalesce(v_type, 'varchar') end,
           true, false, 'Hidden', 'Approved from the review queue; Hidden until a rule says otherwise.'
    where not exists (select 1 from qr_app.dd_column where table_name = i.table_name and column_name = i.column_name);
  end if;
  update qr_app.dd_review_item set resolved_on = v_at where id = p_id;
  perform qr_app.audit('dictionary', i.table_name, case when p_action = 'approve' then 'Approve' else 'Edit' end, u, v_at, jsonb_build_array(jsonb_build_object('field', i.kind || ' ' || coalesce(i.column_name, ''), 'after', case when p_action = 'approve' then 'Approved' else 'Dismissed' end)));
  return jsonb_build_object('ok', true);
end $$;

-- Schema scan: compares the schema the prototype mirrors (qr_demo) with the dictionary and queues what differs.
create or replace function qr_app.run_scan(p_at timestamptz) returns jsonb
language plpgsql as $$
declare n_new integer := 0; n_dropped integer := 0; r record;
begin
  for r in
    select c.table_name, c.column_name, c.data_type from information_schema.columns c
    join qr_app.dd_table t on t.table_name = c.table_name and t.mirrored
    where c.table_schema = 'qr_demo'
      and not exists (select 1 from qr_app.dd_column d where d.table_name = c.table_name and d.column_name = c.column_name)
      and not exists (select 1 from qr_app.dd_review_item i where i.table_name = c.table_name and i.column_name = c.column_name and i.kind = 'New column' and i.resolved_on is null)
  loop
    insert into qr_app.dd_review_item (database, kind, table_name, column_name, detail, found_on)
    values ('System', 'New column', r.table_name, r.column_name, 'New column found by the scan (' || r.data_type || '). It stays invisible to report builders until approved.', p_at);
    update qr_app.dd_table set status = case when status in ('approved', 'suggested') then 'changed' else status end where table_name = r.table_name;
    n_new := n_new + 1;
  end loop;
  for r in
    select d.table_name, d.column_name from qr_app.dd_column d
    join qr_app.dd_table t on t.table_name = d.table_name and t.mirrored
    where not exists (select 1 from information_schema.columns c where c.table_schema = 'qr_demo' and c.table_name = d.table_name and c.column_name = d.column_name)
      and not exists (select 1 from qr_app.dd_review_item i where i.table_name = d.table_name and i.column_name = d.column_name and i.kind = 'Dropped column' and i.resolved_on is null)
  loop
    insert into qr_app.dd_review_item (database, kind, table_name, column_name, detail, found_on)
    values ('System', 'Dropped column', r.table_name, r.column_name, r.column_name || ' is no longer in ' || r.table_name || '.', p_at);
    update qr_app.dd_table set status = case when status in ('approved', 'suggested') then 'changed' else status end where table_name = r.table_name;
    n_dropped := n_dropped + 1;
  end loop;
  insert into qr_app.dd_scan (database, last_scan) values ('System', p_at) on conflict (database) do update set last_scan = excluded.last_scan;
  return jsonb_build_object('newColumns', n_new, 'droppedColumns', n_dropped);
end $$;

create or replace function public.qr_admin_scan(p_ctx jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.require_admin(p_ctx, 'health'); v jsonb;
begin
  v := qr_app.run_scan(qr_app.ctx_at(p_ctx));
  perform qr_app.audit('dictionary', 'scan', 'Edit', qr_app.ctx_user(p_ctx), qr_app.ctx_at(p_ctx), jsonb_build_array(jsonb_build_object('field', 'Schema scan', 'after', v::text)));
  return v;
end $$;

-- Relationships tab: accept or reject a suggested link, add or remove a hand-made one.
create or replace function public.qr_admin_set_relationship(p_ctx jsonb, p_action text, p_child text, p_child_column text, p_parent text, p_parent_column text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary'); u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  if p.dictionary_access in ('read', 'none') or (p.dictionary_access = 'DataExchange' and qr_app.table_module(replace(p_child, 'dbo.', '')) <> 'DataExchange') then
    perform qr_app.fail('QR403', 'The Data Dictionary is read-only for your role, or this table belongs to another module.');
  end if;
  if p_action = 'accept' then
    update qr_app.dd_relationship set source = 'manual' where child = p_child and child_column = p_child_column and parent = p_parent and parent_column = p_parent_column and source = 'suggested';
  elsif p_action = 'reject' or p_action = 'remove' then
    delete from qr_app.dd_relationship where child = p_child and child_column = p_child_column and parent = p_parent and parent_column = p_parent_column and source <> 'foreignKey';
  elsif p_action = 'add' then
    insert into qr_app.dd_relationship (database, child, child_column, parent, parent_column, source)
    select 'System', p_child, p_child_column, p_parent, p_parent_column, 'manual'
    where not exists (select 1 from qr_app.dd_relationship where child = p_child and child_column = p_child_column and parent = p_parent and parent_column = p_parent_column);
  else
    perform qr_app.fail('QR422', 'Unknown action.');
  end if;
  perform qr_app.audit('dictionary', replace(p_child, 'dbo.', ''), 'Edit', u, v_at,
    jsonb_build_array(jsonb_build_object('field', 'Link ' || p_child_column || ' to ' || p_parent || '.' || p_parent_column, 'after', p_action)));
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------------------------
-- A4: Report health
-- ---------------------------------------------------------------------------------------------
-- Everything the validation (the nightly compile) needs, for every saved report and template. A system job in production;
-- in the prototype "Run due schedules now" runs it, so any persona may trigger it (it reads definitions and writes health only).
create or replace function public.qr_admin_reports_for_validation(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.ctx_persona(p_ctx);
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'module', r.module, 'mode', r.mode, 'scopeLevel', r.scope_level,
      'regionIds', to_jsonb(r.region_ids), 'ownerUserId', r.owner_user_id, 'visual', r.visual, 'sqlText', r.sql_text, 'parameters', r.parameters,
      'views', r.views, 'health', r.health, 'dependencies', r.dependencies,
      'scheduled', coalesce((select s.enabled from qr_app.schedule s where s.report_id = r.id), false)) order by r.id)
    from qr_app.query_report r where r.deleted_on is null), '[]'::jsonb);
end $$;

-- Writes the validation results: health and the dependency index. A report that newly turns Broken tells its owner (and the notify list).
create or replace function public.qr_save_health(p_ctx jsonb, p_results jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  x jsonb; r qr_app.query_report; v_changed jsonb := '[]'::jsonb; v_old text; v_list integer[];
begin
  perform qr_app.ctx_persona(p_ctx);
  select user_ids into v_list from qr_app.notify_list where area = 'health';
  for x in select * from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) loop
    select * into r from qr_app.query_report where id = x->>'id' and deleted_on is null;
    if not found then continue; end if;
    v_old := r.health->>'status';
    update qr_app.query_report set
      health = jsonb_build_object('status', x->>'status', 'checkedOn', v_at, 'issues', coalesce(x->'issues', '[]'::jsonb)),
      dependencies = case when x ? 'dependencies' and x->'dependencies' is not null and x->>'status' <> 'Broken' then x->'dependencies' else dependencies end
    where id = r.id;
    if v_old is distinct from (x->>'status') then
      v_changed := v_changed || jsonb_build_array(jsonb_build_object('id', r.id, 'name', r.name, 'before', v_old, 'after', x->>'status'));
      if x->>'status' = 'Broken' then
        perform qr_app.notify_users(array[r.owner_user_id] || coalesce(v_list, '{}'), 'Report "' || r.name || '" no longer works',
          coalesce(x->'issues'->>0, 'It no longer compiles.') || case when exists (select 1 from qr_app.schedule s where s.report_id = r.id and s.enabled) then ' Its scheduled send will be skipped until it is fixed.' else '' end,
          'qr-report:' || r.id, v_at);
      end if;
    end if;
  end loop;
  return jsonb_build_object('changed', v_changed, 'checkedOn', v_at);
end $$;

create or replace function public.qr_admin_health(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.require_admin(p_ctx, 'health');
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_mod text := case when p.dictionary_access = 'DataExchange' then 'DataExchange' else null end;
  v_broken jsonb; v_attn jsonb; v_failed jsonb; v_orphans jsonb; v_pending jsonb; v_changes jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'kind', case when r.scope_level = 'Template' then 'Template' else 'Report' end,
      'ownerUserId', r.owner_user_id, 'ownerName', qr_app.user_name(r.owner_user_id), 'issues', r.health->'issues', 'checkedOn', r.health->>'checkedOn',
      'regionIds', to_jsonb(r.region_ids), 'module', r.module, 'turnedOff', r.turned_off) order by r.name), '[]'::jsonb)
    into v_broken from qr_app.query_report r where r.deleted_on is null and r.health->>'status' = 'Broken' and (v_mod is null or r.module = v_mod);
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'kind', case when r.scope_level = 'Template' then 'Template' else 'Report' end,
      'ownerUserId', r.owner_user_id, 'ownerName', qr_app.user_name(r.owner_user_id), 'issues', r.health->'issues', 'checkedOn', r.health->>'checkedOn',
      'regionIds', to_jsonb(r.region_ids), 'module', r.module, 'turnedOff', r.turned_off) order by r.name), '[]'::jsonb)
    into v_attn from qr_app.query_report r where r.deleted_on is null and r.health->>'status' = 'Needs attention' and (v_mod is null or r.module = v_mod);
  select coalesce(jsonb_agg(jsonb_build_object('runId', l.id, 'reportId', l.report_id, 'reportName', r.name, 'ownerUserId', r.owner_user_id, 'ownerName', qr_app.user_name(r.owner_user_id),
      'startedOn', l.started_on, 'error', l.error, 'status', l.status) order by l.started_on desc), '[]'::jsonb)
    into v_failed from qr_app.run_log l join qr_app.query_report r on r.id = l.report_id
    where l.trigger = 'Scheduled' and l.status in ('Failed', 'Blocked') and l.started_on >= v_at - interval '7 days' and (v_mod is null or r.module = v_mod);
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'ownerUserId', r.owner_user_id, 'ownerName', qr_app.user_name(r.owner_user_id), 'module', r.module,
      'regionIds', to_jsonb(r.region_ids), 'turnedOff', r.turned_off,
      'reason', case when not exists (select 1 from qr_app.run_log l where l.report_id = r.id) then 'Never run'
                     when exists (select 1 from qr_demo."NF_User" nu where nu."UserId" = r.owner_user_id and nu."UserStatusId" <> 1) then 'Owner disabled'
                     else 'District decommissioned' end) order by r.name), '[]'::jsonb)
    into v_orphans from qr_app.query_report r
    where r.deleted_on is null and r.scope_level <> 'Template' and (v_mod is null or r.module = v_mod)
      and (not exists (select 1 from qr_app.run_log l where l.report_id = r.id)
           or exists (select 1 from qr_demo."NF_User" nu where nu."UserId" = r.owner_user_id and nu."UserStatusId" <> 1)
           or exists (select 1 from qr_demo."PR_Region" g where g."RegionId" = any (r.region_ids) and g."IsActive" is false));
  select coalesce(jsonb_agg(jsonb_build_object('table', t.table_name, 'status', t.status, 'kind', 'Table') order by t.table_name), '[]'::jsonb)
    into v_pending from qr_app.dd_table t where t.mirrored and t.status in ('suggested', 'changed') and (v_mod is null or qr_app.table_module(t.table_name) = v_mod);
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'table', i.table_name, 'column', i.column_name, 'detail', i.detail, 'foundOn', i.found_on,
      'affected', qr_app.admin_impact(jsonb_build_array(jsonb_build_object('table', i.table_name, 'column', i.column_name)))) order by i.found_on desc, i.id), '[]'::jsonb)
    into v_changes from qr_app.dd_review_item i where i.resolved_on is null and (v_mod is null or qr_app.table_module(i.table_name) = v_mod);
  return jsonb_build_object(
    'lastScan', (select last_scan from qr_app.dd_scan where database = 'System'),
    'counts', jsonb_build_object('pendingReview', jsonb_array_length(v_pending), 'schemaChanges', jsonb_array_length(v_changes), 'broken', jsonb_array_length(v_broken),
        'needsAttention', jsonb_array_length(v_attn), 'failedRuns', jsonb_array_length(v_failed), 'orphaned', jsonb_array_length(v_orphans),
        'healthy', (select count(*) from qr_app.query_report r where r.deleted_on is null and r.health->>'status' = 'Healthy' and (v_mod is null or r.module = v_mod))),
    'pendingReview', v_pending, 'schemaChanges', v_changes, 'broken', v_broken, 'needsAttention', v_attn, 'failedRuns', v_failed, 'orphans', v_orphans,
    'notify', coalesce((select user_ids from qr_app.notify_list where area = 'health'), '{}'),
    'canNotify', p.dictionary_access in ('all', 'DataExchange'));
end $$;

create or replace function public.qr_admin_users(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'health');
  return coalesce((select jsonb_agg(jsonb_build_object('userId', "UserId", 'name', btrim(coalesce("FirstName", '') || ' ' || coalesce("LastName", '')), 'regionId', "RegionId",
      'active', "UserStatusId" = 1, 'district', (select "Name" from qr_demo."PR_Region" g where g."RegionId" = u."RegionId")) order by "RegionId", "LastName", "FirstName")
    from qr_demo."NF_User" u where "RegionId" in (1, 101, 102, 103)), '[]'::jsonb);
end $$;

create or replace function public.qr_admin_set_notify_list(p_ctx jsonb, p_area text, p_user_ids integer[]) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.require_admin(p_ctx, 'health');
begin
  if p.dictionary_access not in ('all', 'DataExchange') then perform qr_app.fail('QR403', 'Only the Platform team and module PMs change a notify list.'); end if;
  insert into qr_app.notify_list (area, user_ids) values (p_area, coalesce(p_user_ids, '{}')) on conflict (area) do update set user_ids = excluded.user_ids;
  perform qr_app.audit('dictionary', 'notify:' || p_area, 'Edit', qr_app.ctx_user(p_ctx), qr_app.ctx_at(p_ctx), jsonb_build_array(jsonb_build_object('field', 'Notify list', 'after', array_to_string(p_user_ids, ', '))));
  return jsonb_build_object('area', p_area, 'userIds', p_user_ids);
end $$;

create or replace function public.qr_admin_notify_owner(p_ctx jsonb, p_report_id text, p_message text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare r qr_app.query_report;
begin
  perform qr_app.require_admin(p_ctx, 'health');
  select * into r from qr_app.query_report where id = p_report_id and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Report not found.'); end if;
  perform qr_app.notify_users(array[r.owner_user_id], 'About your report "' || r.name || '"', coalesce(nullif(p_message, ''), 'Please check this report.'), 'qr-report:' || r.id, qr_app.ctx_at(p_ctx));
  return jsonb_build_object('notified', qr_app.user_name(r.owner_user_id));
end $$;

create or replace function public.qr_admin_reassign_owner(p_ctx jsonb, p_id text, p_owner integer) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx); r qr_app.query_report; v_before text;
begin
  perform qr_app.require_admin(p_ctx, 'health');
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Report not found.'); end if;
  if not exists (select 1 from qr_demo."NF_User" where "UserId" = p_owner and "UserStatusId" = 1) then perform qr_app.fail('QR422', 'Choose an active user.'); end if;
  v_before := qr_app.user_name(r.owner_user_id);
  update qr_app.query_report set owner_user_id = p_owner, updated_by = u, updated_on = v_at where id = p_id;
  perform qr_app.audit('query_report', p_id, 'Edit', u, v_at, jsonb_build_array(jsonb_build_object('field', 'owner', 'before', v_before, 'after', qr_app.user_name(p_owner))));
  perform qr_app.notify_users(array[p_owner], 'You now own the report "' || r.name || '"', 'It was reassigned in SC Admin.', 'qr-report:' || p_id, v_at);
  return jsonb_build_object('ownerName', qr_app.user_name(p_owner));
end $$;

-- "Turn off": stops the report's schedule and distribution (nothing is deleted). Turn on again only switches the flag back.
create or replace function public.qr_admin_set_off(p_ctx jsonb, p_id text, p_off boolean) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  perform qr_app.require_admin(p_ctx, 'health');
  update qr_app.query_report set turned_off = p_off where id = p_id and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Report not found.'); end if;
  if p_off then
    update qr_app.schedule set enabled = false, next_run = null, updated_by = u, updated_on = v_at where report_id = p_id;
    update qr_app.distribution set enabled = false, updated_by = u, updated_on = v_at where report_id = p_id;
  end if;
  perform qr_app.audit('query_report', p_id, 'Edit', u, v_at, jsonb_build_array(jsonb_build_object('field', 'Report', 'after', case when p_off then 'Turned off (schedule and distribution stopped)' else 'Turned on' end)));
  return jsonb_build_object('turnedOff', p_off);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Run log
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_admin_run_log(p_ctx jsonb, p_filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare v_rows jsonb; v_total integer; v_limit integer := least(coalesce((p_filters->>'limit')::integer, 200), 500);
begin
  perform qr_app.require_admin(p_ctx, 'run-log');
  with f as (
    select l.*, r.name as report_name from qr_app.run_log l left join qr_app.query_report r on r.id = l.report_id
    where (p_filters->>'status' is null or l.status = p_filters->>'status')
      and (p_filters->>'trigger' is null or l.trigger = p_filters->>'trigger')
      and (p_filters->>'regionId' is null or (p_filters->>'regionId')::integer = any (l.region_ids))
      and (p_filters->>'userId' is null or l.user_id = (p_filters->>'userId')::integer)
      and (p_filters->>'report' is null or coalesce(r.name, '') ilike '%' || (p_filters->>'report') || '%')
      and (p_filters->>'from' is null or l.started_on >= (p_filters->>'from')::timestamptz)
      and (p_filters->>'to' is null or l.started_on < (p_filters->>'to')::timestamptz + interval '1 day')
  )
  select count(*), coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'startedOn', x.started_on, 'reportId', x.report_id, 'reportName', x.report_name, 'userId', x.user_id,
      'userName', coalesce(qr_app.user_name(x.user_id), 'System'), 'regionIds', to_jsonb(x.region_ids), 'trigger', x.trigger, 'status', x.status, 'rowCount', x.row_count,
      'durationMs', x.duration_ms, 'truncated', x.truncated, 'containsPii', x.contains_pii, 'reason', x.error) order by x.started_on desc), '[]'::jsonb)
    into v_total, v_rows from (select * from f order by started_on desc limit v_limit) x;
  return jsonb_build_object('rows', v_rows, 'total', (select count(*) from qr_app.run_log l left join qr_app.query_report r on r.id = l.report_id
    where (p_filters->>'status' is null or l.status = p_filters->>'status') and (p_filters->>'trigger' is null or l.trigger = p_filters->>'trigger')
      and (p_filters->>'regionId' is null or (p_filters->>'regionId')::integer = any (l.region_ids)) and (p_filters->>'userId' is null or l.user_id = (p_filters->>'userId')::integer)
      and (p_filters->>'report' is null or coalesce(r.name, '') ilike '%' || (p_filters->>'report') || '%')
      and (p_filters->>'from' is null or l.started_on >= (p_filters->>'from')::timestamptz) and (p_filters->>'to' is null or l.started_on < (p_filters->>'to')::timestamptz + interval '1 day')));
end $$;

-- ---------------------------------------------------------------------------------------------
-- A5: Templates, A6: Smart parameters, A7: PDF template
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_admin_templates(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'templates');
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'module', r.module, 'status', t.status, 'version', t.published_version,
      'copies', (select count(*) from qr_app.query_report c where c.template_origin->>'templateId' = r.id and c.deleted_on is null),
      'updatedBy', qr_app.user_name(coalesce(r.updated_by, r.created_by)), 'updatedOn', coalesce(r.updated_on, r.created_on), 'health', r.health->>'status',
      'versions', (select count(*) from qr_app.template_version v where v.report_id = r.id)) order by r.name)
    from qr_app.query_report r join qr_app.template t on t.report_id = r.id where r.deleted_on is null and r.scope_level = 'Template'), '[]'::jsonb);
end $$;

create or replace function public.qr_admin_template_versions(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'templates');
  return coalesce((select jsonb_agg(jsonb_build_object('version', v.version, 'publishedBy', qr_app.user_name(v.published_by), 'publishedOn', v.published_on,
      'copies', (select count(*) from qr_app.query_report c where c.template_origin->>'templateId' = p_id and (c.template_origin->>'version')::integer = v.version and c.deleted_on is null)) order by v.version desc)
    from qr_app.template_version v where v.report_id = p_id), '[]'::jsonb);
end $$;

-- Publishing a new version tells the owners of copies a newer version exists (copies are never changed automatically).
create or replace function public.qr_set_template_status(p_ctx jsonb, p_id text, p_status text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  r qr_app.query_report;
  v_version integer;
begin
  if not p.can_manage_templates then perform qr_app.fail('QR403', 'Only Customer Support can publish templates.'); end if;
  if p_status not in ('Draft', 'Published') then perform qr_app.fail('QR422', 'Status must be Draft or Published.'); end if;
  select * into r from qr_app.query_report where id = p_id and scope_level = 'Template' and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Template not found.'); end if;
  if p_status = 'Published' then
    select coalesce(published_version, 0) + 1 into v_version from qr_app.template where report_id = p_id;
    update qr_app.template set status = 'Published', published_version = v_version, published_by = u, published_on = v_at where report_id = p_id;
    insert into qr_app.template_version (report_id, version, snapshot, published_by, published_on) values (p_id, v_version, to_jsonb(r), u, v_at);
    perform qr_app.audit('template', p_id, 'Publish', u, v_at, jsonb_build_array(jsonb_build_object('field', 'version', 'before', v_version - 1, 'after', v_version)));
    if v_version > 1 then
      perform qr_app.notify_users(array(select distinct c.owner_user_id from qr_app.query_report c where c.template_origin->>'templateId' = p_id and c.deleted_on is null),
        'A newer version of "' || r.name || '" is available', 'Your copy has not changed. Open the template to see version ' || v_version || '.', null, v_at);
    end if;
  else
    update qr_app.template set status = 'Draft' where report_id = p_id;
    perform qr_app.audit('template', p_id, 'Unpublish', u, v_at, '[]'::jsonb);
  end if;
  select * into r from qr_app.query_report where id = p_id;
  return qr_app.report_json(r, p, u, g);
end $$;

create or replace function public.qr_admin_smart_parameters(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'smart-parameters');
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.name) from qr_app.smart_parameter s), '[]'::jsonb);
end $$;

create or replace function public.qr_admin_save_smart_parameter(p_ctx jsonb, p_id text, p_name text, p_meaning text, p_depends_on text, p_active boolean) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare s qr_app.smart_parameter; u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  perform qr_app.require_admin(p_ctx, 'smart-parameters');
  select * into s from qr_app.smart_parameter where id = p_id;
  if not found then perform qr_app.fail('QR404', 'Smart parameter not found.'); end if;
  if btrim(coalesce(p_name, '')) = '' then perform qr_app.fail('QR422', 'A smart parameter needs a name.'); end if;
  update qr_app.smart_parameter set name = btrim(p_name), meaning = p_meaning, depends_on = nullif(p_depends_on, ''), active = p_active where id = p_id;
  perform qr_app.audit('smart_parameter', p_id, 'Edit', u, v_at, jsonb_build_array(
    jsonb_build_object('field', 'Active', 'before', s.active, 'after', p_active), jsonb_build_object('field', 'Name', 'before', s.name, 'after', btrim(p_name))));
  return to_jsonb((select x from qr_app.smart_parameter x where id = p_id));
end $$;

create or replace function public.qr_admin_pdf_overview(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'pdf-template');
  return jsonb_build_object(
    'html', (select html from qr_app.pdf_template order by (id = 'cybersoft-default') desc limit 1),
    'placeholders', (select placeholders from qr_app.pdf_template order by (id = 'cybersoft-default') desc limit 1),
    'updatedOn', (select updated_on from qr_app.pdf_template order by (id = 'cybersoft-default') desc limit 1),
    'districts', coalesce((select jsonb_agg(jsonb_build_object('regionId', g."RegionId", 'name', g."Name", 'title', v.title, 'subtitle', v.subtitle) order by g."RegionId")
        from qr_demo."PR_Region" g left join qr_app.pdf_template_value v on v.region_id = g."RegionId" where g."RegionId" in (101, 102, 103)), '[]'::jsonb));
end $$;

create or replace function public.qr_admin_save_pdf_template(p_ctx jsonb, p_html text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx); v_id text; v_before text;
begin
  perform qr_app.require_admin(p_ctx, 'pdf-template');
  if p_html is null or p_html !~* '<header' or p_html !~* '<footer' then perform qr_app.fail('QR422', 'The layout needs a header and a footer.'); end if;
  if p_html !~ '\{\{PIINotice\}\}' then perform qr_app.fail('QR422', 'The footer must keep the {{PIINotice}} placeholder so the PII notice can print.'); end if;
  select id, html into v_id, v_before from qr_app.pdf_template order by (id = 'cybersoft-default') desc limit 1;
  update qr_app.pdf_template set html = p_html, updated_by = u, updated_on = v_at where id = v_id;
  perform qr_app.audit('pdf_template', v_id, 'Edit', u, v_at, jsonb_build_array(jsonb_build_object('field', 'Header and footer layout', 'after', 'Updated')));
  return jsonb_build_object('updatedOn', v_at);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Grants: callable with the anon key like the other prototype functions (the persona check is inside)
-- ---------------------------------------------------------------------------------------------
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'qr_admin_%' or p.proname in ('qr_save_health', 'qr_get_dictionary', 'qr_set_template_status')) loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;

-- A scan table row per database (the scan writes it).
insert into qr_app.dd_scan (database, last_scan) values ('System', '2026-12-09T02:00:00Z') on conflict (database) do nothing;

-- The schema the scan finds something new in (Prompt 4 seed case: a review-queue item). Nullable, so the demo data generator is unaffected.
alter table qr_demo."DE_ImportHeader" add column if not exists "RetryCount" integer;

-- Applied as a separate migration (recorded as qr_admin_history): the History tab of A2.
create or replace function public.qr_admin_history(p_ctx jsonb, p_entity text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'dictionary');
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'at', a.at, 'actorUserId', a.actor_user_id,
      'actor', coalesce(qr_app.user_name(a.actor_user_id), 'System'), 'changes', a.changes) order by a.at desc, a.id desc)
    from qr_app.audit_log a where a.entity_type = p_entity and a.entity_id = p_id), '[]'::jsonb);
end $$;
