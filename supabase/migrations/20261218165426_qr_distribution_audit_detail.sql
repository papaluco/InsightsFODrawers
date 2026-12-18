-- Query Reports prototype, Prompt 3b: a saved distribution or schedule change moves the report's updated_on/updated_by ("Changed" and
-- View Configuration's "Updated"), and its audit entry carries what was delivered where so View History can say it in words.
-- Replaces qr_save_distribution. Non-destructive.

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
  v_ch jsonb := '[]'::jsonb;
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
  -- What was delivered where, so View History can say it in words ("CSV to Email, Inbox and SFTP").
  if jsonb_typeof(v_after->'distribution'->'email') = 'object' then v_ch := v_ch || '"Email"'::jsonb; end if;
  if jsonb_typeof(v_after->'distribution'->'inbox') = 'object' then v_ch := v_ch || '"Inbox"'::jsonb; end if;
  if jsonb_typeof(v_after->'distribution'->'ftp') = 'object' then v_ch := v_ch || to_jsonb(coalesce(v_after->'distribution'->'ftp'->>'type', 'FTP')); end if;
  if (v_before->'distribution') is distinct from (v_after->'distribution') then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object('field', 'Distribution',
      'detail', jsonb_build_object('format', v_after->'distribution'->>'format', 'channels', v_ch, 'headers', (v_after->'distribution'->>'include_headers')::boolean,
        'customFileName', v_after->'distribution'->>'custom_file_name', 'threshold', v_after->'distribution'->'threshold'),
      'before', case when v_before->'distribution' is null or (v_before->'distribution'->>'enabled')::boolean is not true then 'Off'
                     else v_before->'distribution'->>'format' end,
      'after', case when (v_after->'distribution'->>'enabled')::boolean is not true then 'Off' else v_after->'distribution'->>'format' end));
  end if;
  if (v_before->'schedule') is distinct from (v_after->'schedule') then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object('field', 'Schedule',
      'detail', jsonb_build_object('kind', v_after->'schedule'->>'kind', 'days', v_after->'schedule'->'days', 'timeLocal', v_after->'schedule'->>'time_local',
        'startDate', v_after->'schedule'->>'start_date', 'endDate', v_after->'schedule'->>'end_date'),
      'before', case when v_before->'schedule' is null or (v_before->'schedule'->>'enabled')::boolean is not true then 'Off' else v_before->'schedule'->>'kind' end,
      'after', case when (v_after->'schedule'->>'enabled')::boolean is not true then 'Off' else v_after->'schedule'->>'kind' end));
  end if;
  if jsonb_array_length(v_changes) > 0 then
    perform qr_app.audit('query_report', p_id, 'Edit', u, v_at, v_changes);
    -- A saved change is a change to the report: "Changed" and View Configuration's "Updated" move (Prompt 3b item 12).
    update qr_app.query_report set updated_by = u, updated_on = v_at where id = p_id;
  end if;
  return v_after || jsonb_build_object('canDistribute', true);
end $$;

revoke execute on function public.qr_save_distribution(jsonb, text, jsonb, jsonb) from public;
grant execute on function public.qr_save_distribution(jsonb, text, jsonb, jsonb) to anon, authenticated;
