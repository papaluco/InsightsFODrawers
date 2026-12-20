-- Query Reports prototype, Prompt 2b: a run whose file contains PII can also keep a PII-free copy, for recipients without PII
-- access (decision 61). Replaces qr_record_delivery (adds `plain` inside p_file), qr_get_run_file (serves the PII-free copy to
-- people without PII access) and qr_list_runs (adds hasPlainFile). Non-destructive.

create table if not exists qr_app.run_file_plain (
  run_log_id  bigint primary key references qr_app.run_log (id) on delete cascade,
  file_name   text not null,
  mime        text not null,
  size_bytes  integer not null,
  encoding    text not null default 'gzip',
  content_b64 text not null
);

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
    if p_file->'plain' is not null and p_file->'plain' <> 'null'::jsonb then
      insert into qr_app.run_file_plain (run_log_id, file_name, mime, size_bytes, encoding, content_b64)
      values (v_id, p_file->'plain'->>'fileName', coalesce(p_file->'plain'->>'mime', 'application/octet-stream'), (p_file->'plain'->>'sizeBytes')::integer,
              coalesce(p_file->'plain'->>'encoding', 'gzip'), p_file->'plain'->>'contentB64');
    end if;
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

create or replace function public.qr_get_run_file(p_ctx jsonb, p_run_id bigint) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report; l qr_app.run_log; f qr_app.run_file; pf qr_app.run_file_plain;
begin
  select * into l from qr_app.run_log where id = p_run_id;
  if found then select * into r from qr_app.query_report where id = l.report_id and deleted_on is null; end if;
  if not found or r.id is null or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'File not found.'); end if;
  if l.contains_pii and coalesce((p_ctx->>'piiViewer')::boolean, false) is not true then
    -- Without PII access the person gets the PII-free copy, if the run kept one.
    select * into pf from qr_app.run_file_plain where run_log_id = p_run_id;
    if not found then perform qr_app.fail('QR403', 'This file contains student PII. You need the PII viewer role to download it.'); end if;
    return jsonb_build_object('fileName', pf.file_name, 'mime', pf.mime, 'encoding', pf.encoding, 'contentB64', pf.content_b64, 'sizeBytes', pf.size_bytes, 'plain', true);
  end if;
  select * into f from qr_app.run_file where run_log_id = p_run_id;
  if not found then perform qr_app.fail('QR404', 'This run did not save a file.'); end if;
  return jsonb_build_object('fileName', f.file_name, 'mime', f.mime, 'encoding', f.encoding, 'contentB64', f.content_b64, 'sizeBytes', f.size_bytes, 'plain', false);
end $$;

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
      'fileName', f.file_name, 'fileSize', f.size_bytes, 'hasPlainFile', pf.run_log_id is not null) order by l.started_on desc, l.id desc)
    from (select * from qr_app.run_log where report_id = p_id and trigger <> 'Preview' order by started_on desc, id desc limit 200) l
    left join qr_app.run_file f on f.run_log_id = l.id
    left join qr_app.run_file_plain pf on pf.run_log_id = l.id), '[]'::jsonb);
end $$;

revoke execute on function public.qr_record_delivery(jsonb, jsonb, jsonb, jsonb, jsonb), public.qr_get_run_file(jsonb, bigint),
  public.qr_list_runs(jsonb, text) from public;
grant execute on function public.qr_record_delivery(jsonb, jsonb, jsonb, jsonb, jsonb), public.qr_get_run_file(jsonb, bigint),
  public.qr_list_runs(jsonb, text) to anon, authenticated;
