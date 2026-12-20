-- Query Reports prototype, Prompt 2b: a saved file from a run that contained PII is downloadable only by PII viewers
-- (decision 61: PII is checked per person). Superseded in the same prompt by 20261217214158_qr_run_file_plain.sql, which
-- adds the PII-free copy; kept because it was applied and recorded.
create or replace function public.qr_get_run_file(p_ctx jsonb, p_run_id bigint) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); r qr_app.query_report; l qr_app.run_log; f qr_app.run_file;
begin
  select * into l from qr_app.run_log where id = p_run_id;
  if found then select * into r from qr_app.query_report where id = l.report_id and deleted_on is null; end if;
  if not found or r.id is null or not qr_app.report_visible(r, p, qr_app.ctx_region(p_ctx)) then perform qr_app.fail('QR404', 'File not found.'); end if;
  if l.contains_pii and coalesce((p_ctx->>'piiViewer')::boolean, false) is not true then
    perform qr_app.fail('QR403', 'This file contains student PII. You need the PII viewer role to download it.');
  end if;
  select * into f from qr_app.run_file where run_log_id = p_run_id;
  if not found then perform qr_app.fail('QR404', 'This run did not save a file.'); end if;
  return jsonb_build_object('fileName', f.file_name, 'mime', f.mime, 'encoding', f.encoding, 'contentB64', f.content_b64, 'sizeBytes', f.size_bytes);
end $$;
