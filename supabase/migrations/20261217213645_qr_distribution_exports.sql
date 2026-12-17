-- Query Reports prototype, Prompt 2b: distribution, scheduling, run files, history, recipients, inbox, PDF settings, full downloads.
-- Everything here is non-destructive (new column, new table, new and replaced functions).
--
-- Same trust model as 20261217210000_qr_saved_objects.sql: every function takes p_ctx { persona, userId, regionId, at } and
-- enforces the permission model against qr_app.persona. Errors use QR403 / QR404 / QR409 / QR422.
--
-- Prototype stand-ins (production replaces them):
--   * Files are stored in qr_app.run_file as gzip + base64 text. Production saves them to Azure Blob Storage (decision 77).
--   * "Delivery" (Email, Inbox, FTP) writes a run_log row, an optional file and inbox messages. Nothing is sent anywhere.
--   * The FTP password is never stored (plan 3.6).

alter table qr_app.run_log add column if not exists detail jsonb;   -- per-recipient outcomes, PII decisions, destinations

create table if not exists qr_app.run_file (
  run_log_id  bigint primary key references qr_app.run_log (id) on delete cascade,
  file_name   text not null,
  mime        text not null,
  size_bytes  integer not null,                 -- size of the file before compression
  encoding    text not null default 'gzip',
  content_b64 text not null
);

-- "Download full data" ignores the row limit (decision 77). The on-screen limit stays 10,000 in the UI; this cap is only a
-- safety net for the prototype function.
create or replace function public.qr_run_query(p_sql text, p_row_limit integer default 10000)
returns jsonb
language plpgsql
security definer
set search_path = qr_demo, pg_temp
as $fn$
declare
  v_sql   text := btrim(coalesce(p_sql, ''));
  v_limit integer := least(greatest(coalesce(p_row_limit, 10000), 1), 1000000);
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

-- ---------------------------------------------------------------------------------------------
-- Permission: Distribute and Distribute Now need Edit, or ownership with Create (PO answer, 2b step 0).
-- ---------------------------------------------------------------------------------------------
create or replace function qr_app.can_distribute_report(r qr_app.query_report, p qr_app.persona, p_user integer, p_region integer) returns boolean
language sql stable as $$
  select r.scope_level <> 'Template' and qr_app.report_visible(r, p, p_region)
    and (p.can_edit or (p.can_create and r.owner_user_id = p_user))
$$;

create or replace function qr_app.distribution_json(p_id text) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'distribution', (select to_jsonb(d) - 'report_id' from qr_app.distribution d where d.report_id = p_id),
    'schedule', (select to_jsonb(s) - 'report_id' from qr_app.schedule s where s.report_id = p_id))
$$;

-- ---------------------------------------------------------------------------------------------
-- Distribute drawer (screen 7), View Configuration (screen 9)
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_get_distribution(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'Report not found.'); end if;
  return qr_app.distribution_json(p_id) || jsonb_build_object(
    'canDistribute', qr_app.can_distribute_report(r, p, qr_app.ctx_user(p_ctx), qr_app.ctx_region(p_ctx)));
end $$;

create or replace function public.qr_save_distribution(p_ctx jsonb, p_id text, p_distribution jsonb, p_schedule jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  r qr_app.query_report;
  v_before jsonb;
  v_ftp jsonb;
  v_changes jsonb := '[]'::jsonb;
  v_after jsonb;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, g) then perform qr_app.fail('QR404', 'Report not found.'); end if;
  if not qr_app.can_distribute_report(r, p, u, g) then
    perform qr_app.fail('QR403', 'You need the Edit permission, or to own this report with Create, to distribute it.');
  end if;

  v_before := qr_app.distribution_json(p_id);
  v_ftp := nullif(p_distribution->'ftp', 'null'::jsonb);
  if v_ftp is not null then v_ftp := v_ftp - 'password'; end if;   -- the password is never stored

  if coalesce((p_distribution->>'enabled')::boolean, false)
     and v_ftp is null and nullif(p_distribution->'email', 'null'::jsonb) is null and nullif(p_distribution->'inbox', 'null'::jsonb) is null then
    perform qr_app.fail('QR422', 'Choose at least one way to deliver the report: Email, Inbox or FTP.');
  end if;

  insert into qr_app.distribution (report_id, enabled, include_headers, custom_file_name, format, threshold, email, inbox, ftp, updated_by, updated_on)
  values (p_id, coalesce((p_distribution->>'enabled')::boolean, false), coalesce((p_distribution->>'includeHeaders')::boolean, true),
          nullif(btrim(coalesce(p_distribution->>'customFileName', '')), ''), coalesce(p_distribution->>'format', 'CSV'),
          (p_distribution->>'threshold')::integer, nullif(p_distribution->'email', 'null'::jsonb), nullif(p_distribution->'inbox', 'null'::jsonb),
          v_ftp, u, v_at)
  on conflict (report_id) do update set enabled = excluded.enabled, include_headers = excluded.include_headers,
    custom_file_name = excluded.custom_file_name, format = excluded.format, threshold = excluded.threshold, email = excluded.email,
    inbox = excluded.inbox, ftp = excluded.ftp, updated_by = excluded.updated_by, updated_on = excluded.updated_on;

  if coalesce((p_schedule->>'enabled')::boolean, false) then
    insert into qr_app.schedule (report_id, enabled, kind, start_date, end_date, days, time_local, next_run, updated_by, updated_on)
    values (p_id, true, coalesce(p_schedule->>'kind', 'Recurring'), (p_schedule->>'startDate')::date, (p_schedule->>'endDate')::date,
            coalesce(array(select jsonb_array_elements_text(p_schedule->'days')), '{}'), (p_schedule->>'timeLocal')::time,
            (p_schedule->>'nextRun')::timestamptz, u, v_at)
    on conflict (report_id) do update set enabled = true, kind = excluded.kind, start_date = excluded.start_date, end_date = excluded.end_date,
      days = excluded.days, time_local = excluded.time_local, next_run = excluded.next_run, updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  else
    update qr_app.schedule set enabled = false, next_run = null, updated_by = u, updated_on = v_at where report_id = p_id;
  end if;

  v_after := qr_app.distribution_json(p_id);
  if (v_before->'distribution') is distinct from (v_after->'distribution') then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object('field', 'Distribution',
      'before', case when v_before->'distribution' is null or (v_before->'distribution'->>'enabled')::boolean is not true then 'Off'
                     else v_before->'distribution'->>'format' end,
      'after', case when (v_after->'distribution'->>'enabled')::boolean is not true then 'Off' else v_after->'distribution'->>'format' end));
  end if;
  if (v_before->'schedule') is distinct from (v_after->'schedule') then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object('field', 'Schedule',
      'before', case when v_before->'schedule' is null or (v_before->'schedule'->>'enabled')::boolean is not true then 'Off' else v_before->'schedule'->>'kind' end,
      'after', case when (v_after->'schedule'->>'enabled')::boolean is not true then 'Off' else v_after->'schedule'->>'kind' end));
  end if;
  if jsonb_array_length(v_changes) > 0 then
    perform qr_app.audit('query_report', p_id, 'Edit', u, v_at, v_changes);
  end if;
  return v_after || jsonb_build_object('canDistribute', true);
end $$;

-- Schedules the viewer may see, for the "Run due schedules now" demo button (stands in for the background job).
create or replace function public.qr_list_due_schedules(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('reportId', r.id, 'name', r.name, 'regionIds', to_jsonb(r.region_ids)) || qr_app.distribution_json(r.id)
                     order by r.id)
    from qr_app.query_report r
    join qr_app.schedule s on s.report_id = r.id and s.enabled
    join qr_app.distribution d on d.report_id = r.id and d.enabled
    where r.deleted_on is null and r.scope_level <> 'Template' and qr_app.report_visible(r, p, g)), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Runs, files, history (screens 10, 11)
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_list_runs(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'Report not found.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'status', l.status, 'startedOn', l.started_on, 'trigger', l.trigger, 'userId', l.user_id,
      'runBy', coalesce(qr_app.user_name(l.user_id), 'System'), 'rowCount', l.row_count, 'truncated', l.truncated,
      'containsPii', l.contains_pii, 'error', l.error, 'detail', l.detail,
      'fileName', f.file_name, 'fileSize', f.size_bytes) order by l.started_on desc, l.id desc)
    from (select * from qr_app.run_log where report_id = p_id and trigger <> 'Preview' order by started_on desc, id desc limit 200) l
    left join qr_app.run_file f on f.run_log_id = l.id), '[]'::jsonb);
end $$;

create or replace function public.qr_get_run_file(p_ctx jsonb, p_run_id bigint) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report; l qr_app.run_log; f qr_app.run_file;
begin
  select * into l from qr_app.run_log where id = p_run_id;
  if found then select * into r from qr_app.query_report where id = l.report_id and deleted_on is null; end if;
  if not found or r.id is null or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'File not found.'); end if;
  select * into f from qr_app.run_file where run_log_id = p_run_id;
  if not found then perform qr_app.fail('QR404', 'This run did not save a file.'); end if;
  return jsonb_build_object('fileName', f.file_name, 'mime', f.mime, 'encoding', f.encoding, 'contentB64', f.content_b64, 'sizeBytes', f.size_bytes);
end $$;

-- View History (screen 11): the standard audit trail. Anyone who can view the report can read it (PO answer, 2b step 0).
create or replace function public.qr_list_audit(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report;
begin
  select * into r from qr_app.query_report where id = p_id;
  -- A deleted report's history stays readable to those who could have seen it; anything else is not found.
  if not found or not p.can_view
     or (r.deleted_on is null and not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)))
     or (r.deleted_on is not null and r.scope_level <> 'Template' and p.kind <> 'cybersoft' and not (r.region_ids @> array[qr_app.ctx_region(p_ctx)])) then
    perform qr_app.fail('QR404', 'Report not found.');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'at', a.at, 'actorUserId', a.actor_user_id,
      'actor', coalesce(qr_app.user_name(a.actor_user_id), 'System'), 'changes', a.changes) order by a.at desc, a.id desc)
    from qr_app.audit_log a where a.entity_type in ('query_report', 'template') and a.entity_id = p_id), '[]'::jsonb);
end $$;

-- One call records a delivery or export: the run, its file, inbox messages, and the bookkeeping that goes with it
-- (schedule advance, full-download job). p_run uses the qr_log_run shape plus `system` (true = run by System) and `detail`.
create or replace function public.qr_record_delivery(p_ctx jsonb, p_run jsonb, p_file jsonb, p_inbox jsonb, p_extra jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_id bigint;
  v_system boolean := coalesce((p_run->>'system')::boolean, false);
  v_report text := nullif(p_run->>'reportId', '');
  v_msg jsonb;
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to run Query Reports.'); end if;
  insert into qr_app.run_log (report_id, user_id, region_ids, trigger, status, started_on, finished_on, row_count, truncated, duration_ms,
    sql_display, sql_executed, error, contains_pii, file_ref, detail)
  values (v_report, case when v_system then null else u end,
    coalesce(array(select jsonb_array_elements_text(p_run->'regionIds')::integer), '{}'), coalesce(p_run->>'trigger', 'Manual'),
    coalesce(p_run->>'status', 'Success'), v_at, v_at + make_interval(secs => coalesce((p_run->>'durationMs')::numeric, 0) / 1000.0),
    (p_run->>'rowCount')::integer, coalesce((p_run->>'truncated')::boolean, false), (p_run->>'durationMs')::numeric::integer,
    p_run->>'sqlDisplay', p_run->>'sqlExecuted', p_run->>'error', coalesce((p_run->>'containsPii')::boolean, false),
    p_file->>'fileName', p_run->'detail')
  returning id into v_id;

  if p_file is not null and p_file <> 'null'::jsonb then
    insert into qr_app.run_file (run_log_id, file_name, mime, size_bytes, encoding, content_b64)
    values (v_id, p_file->>'fileName', coalesce(p_file->>'mime', 'application/octet-stream'), (p_file->>'sizeBytes')::integer,
            coalesce(p_file->>'encoding', 'gzip'), p_file->>'contentB64');
  end if;

  if p_inbox is not null and p_inbox <> 'null'::jsonb then
    for v_msg in select * from jsonb_array_elements(p_inbox) loop
      insert into qr_app.inbox_message (user_id, subject, body, link, created_on)
      values ((v_msg->>'userId')::integer, v_msg->>'subject', v_msg->>'body', replace(coalesce(v_msg->>'link', ''), '{runId}', v_id::text), v_at);
    end loop;
  end if;

  if p_extra ? 'scheduleReportId' then
    update qr_app.schedule set next_run = (p_extra->>'nextRun')::timestamptz, enabled = coalesce((p_extra->>'keepEnabled')::boolean, true)
    where report_id = p_extra->>'scheduleReportId';
  end if;
  if p_extra ? 'jobId' then
    update qr_app.export_job set status = coalesce(p_extra->>'jobStatus', 'Ready'), ready_on = v_at, run_log_id = v_id,
      file_url = 'qr-download://run/' || v_id where id = (p_extra->>'jobId')::bigint;
  end if;
  return jsonb_build_object('runId', v_id);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Download full data (screen 12): the job queue
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_create_export_job(p_ctx jsonb, p_report_id text, p_format text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); v_id bigint; v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to run Query Reports.'); end if;
  insert into qr_app.export_job (report_id, user_id, format, status, requested_on)
  values (nullif(p_report_id, ''), qr_app.ctx_user(p_ctx), p_format, 'Queued', v_at) returning id into v_id;
  return jsonb_build_object('jobId', v_id);
end $$;

create or replace function public.qr_set_export_job(p_ctx jsonb, p_job_id bigint, p_status text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to run Query Reports.'); end if;
  update qr_app.export_job set status = p_status, ready_on = case when p_status in ('Ready', 'Failed') then qr_app.ctx_at(p_ctx) else ready_on end
  where id = p_job_id and user_id = qr_app.ctx_user(p_ctx);
  return jsonb_build_object('jobId', p_job_id, 'status', p_status);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Recipients: users and roles of the district (Distribute and Email Now)
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_list_recipients(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return jsonb_build_object(
    'users', coalesce((
      select jsonb_agg(jsonb_build_object('userId', u."UserId", 'name', btrim(coalesce(u."FirstName", '') || ' ' || coalesce(u."LastName", '')),
        'active', u."UserStatusId" = 1,
        'roleIds', coalesce((select jsonb_agg(ur."RoleId" order by ur."RoleId") from qr_demo."NF_UserRole" ur where ur."UserId" = u."UserId"), '[]'::jsonb))
        order by u."LastName", u."FirstName")
      from qr_demo."NF_User" u where u."RegionId" = g), '[]'::jsonb),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('roleId', r."RoleId", 'name', r."RoleDescription") order by r."RoleDescription")
      from qr_demo."NF_Role" r
      where r."RoleId" in (select ur."RoleId" from qr_demo."NF_UserRole" ur join qr_demo."NF_User" u on u."UserId" = ur."UserId" where u."RegionId" = g)), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------------------------
-- Prototype inbox (Inbox deliveries and full-download links)
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_list_inbox(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.ctx_persona(p_ctx);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'subject', m.subject, 'body', m.body, 'link', m.link, 'createdOn', m.created_on,
      'read', m.read_on is not null) order by m.created_on desc, m.id desc)
    from (select * from qr_app.inbox_message where user_id = qr_app.ctx_user(p_ctx) order by created_on desc, id desc limit 100) m), '[]'::jsonb);
end $$;

create or replace function public.qr_mark_inbox_read(p_ctx jsonb, p_id bigint) returns boolean
language plpgsql security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.ctx_persona(p_ctx);
  update qr_app.inbox_message set read_on = coalesce(read_on, qr_app.ctx_at(p_ctx)) where id = p_id and user_id = qr_app.ctx_user(p_ctx);
  return true;
end $$;

-- ---------------------------------------------------------------------------------------------
-- PDF template values (Settings → System Settings → Reports; brief A7). Title and subtitle are set by district admins;
-- the layout is one CyberSoft template (Prompt 4 edits it).
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_get_pdf_settings(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare g integer := qr_app.ctx_region(p_ctx);
begin
  perform qr_app.ctx_persona(p_ctx);
  return jsonb_build_object(
    'regionId', g,
    'title', coalesce((select title from qr_app.pdf_template_value where region_id = g), ''),
    'subtitle', coalesce((select subtitle from qr_app.pdf_template_value where region_id = g), ''),
    'updatedBy', (select qr_app.user_name(updated_by) from qr_app.pdf_template_value where region_id = g),
    'updatedOn', (select updated_on from qr_app.pdf_template_value where region_id = g),
    'templateId', (select id from qr_app.pdf_template order by id limit 1),
    'templateHtml', (select html from qr_app.pdf_template order by id limit 1));
end $$;

create or replace function public.qr_set_pdf_settings(p_ctx jsonb, p_title text, p_subtitle text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_before qr_app.pdf_template_value;
begin
  -- District admin right (plan 9.2 default: District IT holds it).
  if p.id <> 'district-it' then perform qr_app.fail('QR403', 'Only a district administrator can change the PDF title and subtitle.'); end if;
  if char_length(coalesce(p_title, '')) > 100 or char_length(coalesce(p_subtitle, '')) > 100 then
    perform qr_app.fail('QR422', 'The title and subtitle can each be up to 100 characters.');
  end if;
  select * into v_before from qr_app.pdf_template_value where region_id = g;
  insert into qr_app.pdf_template_value (region_id, title, subtitle, updated_by, updated_on)
  values (g, btrim(coalesce(p_title, '')), btrim(coalesce(p_subtitle, '')), u, v_at)
  on conflict (region_id) do update set title = excluded.title, subtitle = excluded.subtitle, updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  perform qr_app.audit('pdf_template', g::text, 'Edit', u, v_at, jsonb_build_array(
    jsonb_build_object('field', 'Title', 'before', coalesce(v_before.title, ''), 'after', btrim(coalesce(p_title, ''))),
    jsonb_build_object('field', 'Subtitle', 'before', coalesce(v_before.subtitle, ''), 'after', btrim(coalesce(p_subtitle, '')))));
  return public.qr_get_pdf_settings(p_ctx);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Grants (same pattern as the saved-object functions: browser roles may call the public functions only)
-- ---------------------------------------------------------------------------------------------
revoke execute on function public.qr_get_distribution(jsonb, text), public.qr_save_distribution(jsonb, text, jsonb, jsonb),
  public.qr_list_due_schedules(jsonb), public.qr_list_runs(jsonb, text), public.qr_get_run_file(jsonb, bigint),
  public.qr_list_audit(jsonb, text), public.qr_record_delivery(jsonb, jsonb, jsonb, jsonb, jsonb),
  public.qr_create_export_job(jsonb, text, text), public.qr_set_export_job(jsonb, bigint, text), public.qr_list_recipients(jsonb),
  public.qr_list_inbox(jsonb), public.qr_mark_inbox_read(jsonb, bigint), public.qr_get_pdf_settings(jsonb),
  public.qr_set_pdf_settings(jsonb, text, text) from public;
grant execute on function public.qr_get_distribution(jsonb, text), public.qr_save_distribution(jsonb, text, jsonb, jsonb),
  public.qr_list_due_schedules(jsonb), public.qr_list_runs(jsonb, text), public.qr_get_run_file(jsonb, bigint),
  public.qr_list_audit(jsonb, text), public.qr_record_delivery(jsonb, jsonb, jsonb, jsonb, jsonb),
  public.qr_create_export_job(jsonb, text, text), public.qr_set_export_job(jsonb, bigint, text), public.qr_list_recipients(jsonb),
  public.qr_list_inbox(jsonb), public.qr_mark_inbox_read(jsonb, bigint), public.qr_get_pdf_settings(jsonb),
  public.qr_set_pdf_settings(jsonb, text, text) to anon, authenticated;
revoke execute on all functions in schema qr_app from public;
