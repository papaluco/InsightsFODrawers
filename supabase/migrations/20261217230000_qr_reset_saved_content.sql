-- Query Reports prototype, Prompt 2a: Reset demo data also restores the saved content (reports, templates, runs).
--
-- Applied through the Supabase connector (recorded as 20261217212901); the destructive statements live inside the function body.
-- (TRUNCATE / DELETE of prototype saved content), which the Supabase connector won't run without interactive confirmation.
-- Until it is applied, the prototype bar's Reset demo data regenerates the fake qr_demo data and settings only, and
-- reports saved during a demo stay.
--
-- Safe to re-run. Replaces public.qr_reset_demo() (still granted to anon for the prototype only; production must
-- never expose a reset to the anon key).

create or replace function qr_app.qr_clear_saved_content() returns void
language plpgsql set search_path = qr_app, pg_temp as $fn$
begin
  -- query_report cascades to favorites, templates, template versions, widgets, distribution, schedule and run_log.
  truncate qr_app.query_report, qr_app.run_log, qr_app.export_job, qr_app.inbox_message cascade;
  delete from qr_app.audit_log where entity_type in ('query_report', 'template', 'widget', 'dashboard');
  alter sequence qr_app.report_id_seq restart with 100;
end
$fn$;

create or replace function public.qr_reset_demo()
returns jsonb
language plpgsql
security definer
set search_path = qr_app, qr_demo, pg_temp
as $fn$
declare
  v_result jsonb;
begin
  perform qr_demo.qr_clear_demo_data();
  v_result := qr_demo.qr_generate_demo_data();
  perform qr_app.qr_seed_app_state();
  perform qr_app.qr_clear_saved_content();
  perform qr_app.qr_seed_content();
  return v_result;
end
$fn$;

revoke execute on function qr_app.qr_clear_saved_content() from public;
revoke execute on function public.qr_reset_demo() from public;
grant execute on function public.qr_reset_demo() to anon, authenticated;
