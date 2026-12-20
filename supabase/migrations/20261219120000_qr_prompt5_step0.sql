-- Query Reports prototype, Prompt 5 step 0 (items 38-40, 44). APPLIED with execute_sql and recorded in the history by hand.
alter table qr_app.dashboard add column if not exists description text;
alter table qr_app.dashboard add column if not exists last_refreshed_on timestamptz;

-- 44: Platform admin sees every admin area, Templates included (publishing stays with Customer Support).
update qr_app.persona set admin_tabs = array['dictionary','health','run-log','templates','smart-parameters','pdf-template','global-dashboards'] where id = 'platform-admin';

-- 40: district-facing text never shows raw table or column names: "(DE_Vendor.Description)" is dropped.
create or replace function qr_app.friendly_only(p_text text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p_text, ''), ' \([A-Za-z_]+\.[A-Za-z_]+\)', '', 'g') $$;

-- 40: a rule change tells the owner of each affected report, by report name, in friendly terms, with a link to the report.
-- The first element of p_audit may be { "field": "_notice", "after": "<what changed, friendly>", "effect": "Breaks" | "Needs attention" }; it is not audited.
create or replace function public.qr_admin_save_rules(p_ctx jsonb, p_table text, p_table_changes jsonb, p_columns jsonb, p_audit jsonb, p_notify boolean default true) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.require_admin(p_ctx, 'dictionary');
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  t qr_app.dd_table;
  c jsonb; x jsonb;
  v_targets jsonb := '[]'::jsonb;
  v_affected jsonb;
  v_list integer[];
  v_notice text; v_effect text;
  v_audit jsonb;
begin
  select * into t from qr_app.dd_table where table_name = p_table and mirrored;
  if not found then perform qr_app.fail('QR404', 'Table not found in the dictionary.'); end if;
  if p.dictionary_access = 'read' or p.dictionary_access = 'none' or (p.dictionary_access = 'DataExchange' and qr_app.table_module(p_table) <> 'DataExchange') then
    perform qr_app.fail('QR403', 'The Data Dictionary is read-only for your role, or this table belongs to another module.');
  end if;
  select e->>'after', e->>'effect' into v_notice, v_effect from jsonb_array_elements(coalesce(p_audit, '[]'::jsonb)) e where e->>'field' = '_notice' limit 1;
  select coalesce(jsonb_agg(e), '[]'::jsonb) into v_audit from jsonb_array_elements(coalesce(p_audit, '[]'::jsonb)) e where e->>'field' <> '_notice';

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
  perform qr_app.audit('dictionary', p_table, 'Edit', u, v_at, v_audit);

  v_affected := case when jsonb_array_length(v_targets) > 0 then qr_app.admin_impact(v_targets) else '[]'::jsonb end;
  if p_notify and jsonb_array_length(v_affected) > 0 then
    for x in select * from jsonb_array_elements(v_affected) loop
      perform qr_app.notify_users(array[(x->>'ownerUserId')::integer],
        'Your report "' || (x->>'name') || '" needs a look',
        coalesce(v_notice, 'Something this report uses changed.') || ' ' ||
          case when v_effect = 'Breaks' then 'The report stops working until it is changed.' else 'It keeps working, but some people can no longer see that information.' end,
        'qr-report:' || (x->>'id'), v_at);
    end loop;
    select user_ids into v_list from qr_app.notify_list where area = 'dictionary:' || qr_app.table_module(p_table);
    perform qr_app.notify_users(v_list, 'Data Dictionary change in ' || p_table, jsonb_array_length(v_affected) || ' report(s) use what changed.', null, v_at);
  end if;
  return jsonb_build_object('affected', v_affected);
end $$;

-- 40: the "no longer works" message names the report and says what is wrong in friendly terms, with a link to it.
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
        perform qr_app.notify_users(array[r.owner_user_id] || coalesce(v_list, '{}'), 'Your report "' || r.name || '" no longer works',
          coalesce(nullif(qr_app.friendly_only(x->'issues'->>0), ''), 'It no longer runs.') ||
          case when exists (select 1 from qr_app.schedule s where s.report_id = r.id and s.enabled) then ' Its scheduled send is skipped until it is fixed.' else '' end,
          'qr-report:' || r.id, v_at);
      end if;
    end if;
  end loop;
  return jsonb_build_object('changed', v_changed, 'checkedOn', v_at);
end $$;

create or replace function public.qr_admin_notify_owner(p_ctx jsonb, p_report_id text, p_message text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare r qr_app.query_report;
begin
  perform qr_app.require_admin(p_ctx, 'health');
  select * into r from qr_app.query_report where id = p_report_id and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Report not found.'); end if;
  perform qr_app.notify_users(array[r.owner_user_id], 'Your report "' || r.name || '" needs attention',
    coalesce(nullif(p_message, ''), nullif(qr_app.friendly_only(r.health->'issues'->>0), ''), 'Please check it.'), 'qr-report:' || r.id, qr_app.ctx_at(p_ctx));
  return jsonb_build_object('notified', qr_app.user_name(r.owner_user_id));
end $$;

-- 46 (removing the "Match" rows) is in 20261219120300_qr_remove_match_artifacts.sql: it deletes rows, so it waits for approval.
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
    where d.column_name <> 'Match' -- TEMPORARY until the 79 spreadsheet-artifact rows are deleted (20261219120300, awaiting approval); then remove this line
      and not exists (select 1 from information_schema.columns c where c.table_schema = 'qr_demo' and c.table_name = d.table_name and c.column_name = d.column_name)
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

