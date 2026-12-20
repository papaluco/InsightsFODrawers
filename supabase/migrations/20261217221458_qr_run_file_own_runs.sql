-- Query Reports prototype, Prompt 2b: a run of a report that was never saved has no report to check access against. Its file
-- belongs to the person who ran it (full downloads of an unsaved report). Replaces qr_get_run_file. Non-destructive.
create or replace function public.qr_get_run_file(p_ctx jsonb, p_run_id bigint) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report; l qr_app.run_log; f qr_app.run_file; pf qr_app.run_file_plain;
begin
  select * into l from qr_app.run_log where id = p_run_id;
  if not found then perform qr_app.fail('QR404', 'File not found.'); end if;
  if l.report_id is null then
    if l.user_id is distinct from qr_app.ctx_user(p_ctx) then perform qr_app.fail('QR404', 'File not found.'); end if;
  else
    select * into r from qr_app.query_report where id = l.report_id and deleted_on is null;
    if not found or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'File not found.'); end if;
  end if;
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

revoke execute on function public.qr_get_run_file(jsonb, bigint) from public;
grant execute on function public.qr_get_run_file(jsonb, bigint) to anon, authenticated;
