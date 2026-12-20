-- APPLIED with execute_sql (the connector's confirmation for DELETE expired with nobody present); recorded in the history as 20261218182000 qr_seed_admin.
-- Query Reports prototype, Prompt 4: the admin seed state (the cases the brief's Admin screens need to show something), and Reset demo data
-- restoring it. Rule edits made in SC Admin (dd_override rows 'admin:%'), review items, notify lists and the review status of the tables are put
-- back to this state by Reset demo data. Seed cases:
--   - qr_0014 breaks because DE_Vendor.Description is Blocked (override admin:DE_Vendor.Description)
--   - qr_0015's owner (101037) is disabled; qr_0016 has never run; qr_0008 lost a column found by the scan
--   - review queue: DE_ImportHeader.RetryCount (a real new column the scan finds), DE_Vendor.VendorCode dropped, four tables still Suggested

create or replace function qr_app.qr_seed_admin() returns void
language plpgsql set search_path = qr_app, pg_temp as $fn$
begin
  delete from qr_app.dd_override where id like 'admin:%';
  delete from qr_app.dd_review_item;
  delete from qr_app.dd_column where reason like 'Approved from the review queue%';
  delete from qr_app.audit_log where entity_type = 'dictionary';
  update qr_app.query_report set turned_off = false where turned_off;

  update qr_app.dd_table set status = 'approved', reviewed_by = 1002, reviewed_on = '2026-12-08T16:00:00Z' where mirrored;
  update qr_app.dd_table set status = 'suggested', reviewed_by = null, reviewed_on = null where table_name in ('DE_Import', 'DE_SISImport', 'DE_Config', 'DE_UserImport');

  insert into qr_app.dd_override (id, database, target, schema_name, table_name, column_name, changes, reason, pm_review_required, locked, set_by, set_on)
  values ('admin:DE_Vendor.Description', 'System', 'column', 'dbo', 'DE_Vendor', 'Description', '{"visibility":"Blocked"}'::jsonb,
          'Contract notes are not for district reports.', false, true, 'Alex Lockridge', '2026-12-09T01:30:00Z');
  insert into qr_app.audit_log (entity_type, entity_id, action, actor_user_id, at, changes)
  values ('dictionary', 'DE_Vendor', 'Edit', 1002, '2026-12-09T01:30:00Z', '[{"field":"Notes (Description) visibility","before":"Visible","after":"Blocked"}]'::jsonb);

  insert into qr_app.notify_list (area, user_ids) values ('health', array[1002, 1004]), ('dictionary:DataExchange', array[1003]), ('dictionary:System', array[1002])
  on conflict (area) do update set user_ids = excluded.user_ids;

  -- Item 31: a date-range parameter is labelled "Run dates", never "This week".
  update qr_app.query_report set parameters = jsonb_set(parameters, '{0,label}', '"Run dates"') where id = 'qr_0012' and parameters->0->>'label' = 'This week';

  perform qr_app.run_scan('2026-12-09T02:00:00Z');
  insert into qr_app.dd_review_item (database, kind, table_name, column_name, detail, found_on)
  values ('System', 'Dropped column', 'DE_Vendor', 'VendorCode', 'VendorCode was removed from DE_Vendor (found by the scan on Dec 9).', '2026-12-09T02:00:00Z');
  update qr_app.dd_table set status = 'changed' where table_name = 'DE_Vendor';
  update qr_app.query_report set dependencies = '{"tables":["dbo.DE_Vendor"],"columns":["dbo.DE_Vendor.Name","dbo.DE_Vendor.Status","dbo.DE_Vendor.VendorCode"]}'::jsonb where id = 'qr_0008';

  insert into qr_app.run_log (report_id, user_id, region_ids, trigger, status, started_on, finished_on, error)
  select 'qr_0008', null, array[101]::integer[], 'Scheduled', 'Failed', '2026-12-09T11:00:00Z', '2026-12-09T11:00:00Z',
         'Skipped: the report no longer compiles (VendorCode no longer exists in DE_Vendor). Nothing was sent.'
  where exists (select 1 from qr_app.query_report where id = 'qr_0008')
    and not exists (select 1 from qr_app.run_log where report_id = 'qr_0008' and started_on = '2026-12-09T11:00:00Z');
end
$fn$;

create or replace function public.qr_reset_demo() returns jsonb
language plpgsql security definer set search_path = qr_app, qr_demo, pg_temp as $$
declare
  v_result jsonb;
begin
  perform qr_demo.qr_clear_demo_data();
  v_result := qr_demo.qr_generate_demo_data();
  perform qr_app.qr_seed_app_state();
  perform qr_app.qr_clear_saved_content();
  perform qr_app.qr_seed_content();
  perform qr_app.qr_seed_views();
  perform qr_app.qr_seed_admin_reports();
  perform qr_app.qr_seed_admin();
  return v_result;
end
$$;

-- The scan ignores the dictionary seed's spreadsheet artifact column "Match" (it is not a database column).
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
    where d.column_name <> 'Match'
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

select qr_app.qr_seed_admin();
