-- Smoke-test cleanup (applied with execute_sql, recorded by hand as 20261220110000).
-- 1. qr_set_pdf_settings: saving the values already there writes nothing and leaves no history entry.
-- 2. qr_admin_purge_dashboard: empties the bin for a deleted, non-seeded dashboard (and its history).
-- 3. qr_admin_purge_report: empties the bin for a deleted throwaway report (id qr_0100 or later, named "Smoke ...").

create or replace function public.qr_set_pdf_settings(p_ctx jsonb, p_title text, p_subtitle text)
 returns jsonb language plpgsql security definer set search_path to 'qr_app', 'pg_temp' as $function$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_before qr_app.pdf_template_value;
  v_title text := btrim(coalesce(p_title, ''));
  v_sub text := btrim(coalesce(p_subtitle, ''));
begin
  if p.id <> 'district-it' then perform qr_app.fail('QR403', 'Only a district administrator can change the PDF title and subtitle.'); end if;
  if char_length(coalesce(p_title, '')) > 100 or char_length(coalesce(p_subtitle, '')) > 100 then
    perform qr_app.fail('QR422', 'The title and subtitle can each be up to 100 characters.');
  end if;
  select * into v_before from qr_app.pdf_template_value where region_id = g;
  if found and coalesce(v_before.title, '') = v_title and coalesce(v_before.subtitle, '') = v_sub then
    return public.qr_get_pdf_settings(p_ctx);
  end if;
  insert into qr_app.pdf_template_value (region_id, title, subtitle, updated_by, updated_on)
  values (g, v_title, v_sub, u, v_at)
  on conflict (region_id) do update set title = excluded.title, subtitle = excluded.subtitle, updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  perform qr_app.audit('pdf_template', g::text, 'Edit', u, v_at, jsonb_build_array(
    jsonb_build_object('field', 'Title', 'before', coalesce(v_before.title, ''), 'after', v_title),
    jsonb_build_object('field', 'Subtitle', 'before', coalesce(v_before.subtitle, ''), 'after', v_sub)));
  return public.qr_get_pdf_settings(p_ctx);
end $function$;

create or replace function public.qr_admin_purge_dashboard(p_ctx jsonb, p_id text)
 returns jsonb language plpgsql security definer set search_path to 'qr_app', 'pg_temp' as $function$
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  if p_id in ('d_0001', 'd_0002', 'd_0003') then perform qr_app.fail('QR403', 'The seeded dashboards can only be restored by Reset demo data.'); end if;
  if not exists (select 1 from qr_app.dashboard where id = p_id and deleted_on is not null) then perform qr_app.fail('QR404', 'Only a deleted dashboard can be purged.'); end if;
  delete from qr_app.audit_log where entity_type = 'dashboard' and entity_id = p_id;
  delete from qr_app.dashboard where id = p_id and deleted_on is not null;
  return jsonb_build_object('id', p_id, 'purged', true);
end $function$;

create or replace function public.qr_admin_purge_report(p_ctx jsonb, p_id text)
 returns jsonb language plpgsql security definer set search_path to 'qr_app', 'pg_temp' as $function$
begin
  perform qr_app.require_admin(p_ctx, 'health');
  if not exists (select 1 from qr_app.query_report where id = p_id and deleted_on is not null and id ~ '^qr_[0-9]+$' and substring(id from 4)::integer >= 100 and name like 'Smoke %') then
    perform qr_app.fail('QR404', 'Only a deleted test report can be purged.');
  end if;
  delete from qr_app.audit_log where entity_type = 'query_report' and entity_id = p_id;
  delete from qr_app.query_report where id = p_id;
  return jsonb_build_object('id', p_id, 'purged', true);
end $function$;

grant execute on function public.qr_admin_purge_dashboard(jsonb, text) to anon, authenticated;
grant execute on function public.qr_admin_purge_report(jsonb, text) to anon, authenticated;
