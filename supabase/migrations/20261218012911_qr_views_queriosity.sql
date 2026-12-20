-- Query Reports prototype, Prompt 3: saved views, Queriosity settings with a permission check, the ZIP lookup for the map widget,
-- and recent runs across reports (the Reports Directory). Non-destructive.

-- Saved views (decision 65). A report keeps a list of named views: Table, Print (with its settings) and, in Insights, widgets
-- (Chart and Pivot). Views are stored on the report (query_report.views, widget definitions inline) and each widget view is
-- mirrored to qr_app.widget, the shape the later dashboards use ("Saved object definitions"). Changing views is changing the
-- report: it needs the right to edit it (Edit, or owner with Create on a Visual report), bumps the version and is audited.
create or replace function public.qr_save_views(p_ctx jsonb, p_id text, p_views jsonb, p_default text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  r qr_app.query_report;
  v jsonb;
  w jsonb;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, g) then perform qr_app.fail('QR404', 'Report not found.'); end if;
  if not qr_app.can_edit_report(r, p, u, g) then perform qr_app.fail('QR403', 'You do not have permission to change this report.'); end if;
  if jsonb_typeof(p_views) <> 'array' or jsonb_array_length(p_views) = 0 then perform qr_app.fail('QR422', 'A report keeps at least its Table view.'); end if;
  if not exists (select 1 from jsonb_array_elements(p_views) e where e->>'id' = p_default) then perform qr_app.fail('QR422', 'The default view must be one of the views.'); end if;

  for v in select * from jsonb_array_elements(p_views) loop
    if v->>'type' not in ('table', 'print', 'widget') then perform qr_app.fail('QR422', 'Unknown view type.'); end if;
    if btrim(coalesce(v->>'name', '')) = '' then perform qr_app.fail('QR422', 'Every view needs a name.'); end if;
    if v->>'type' = 'widget' then
      w := v->'widget';
      if w is null or w->>'id' is null then perform qr_app.fail('QR422', 'A chart or pivot view needs its widget.'); end if;
      insert into qr_app.widget (id, version, name, query_report_id, type, mapping, filters, sort, top, drill, format, created_by, created_on)
      values (w->>'id', 1, v->>'name', p_id, w->>'type', coalesce(w->'mapping', '{}'), coalesce(w->'filters', '[]'), coalesce(w->'sort', '[]'),
              nullif(w->>'top', '')::integer, coalesce(w->'drill', '{"mode":"rows","path":[],"target":null}'), coalesce(w->'format', '{}'), u, v_at)
      on conflict (id) do update set version = qr_app.widget.version + 1, name = excluded.name, type = excluded.type, mapping = excluded.mapping,
        filters = excluded.filters, sort = excluded.sort, top = excluded.top, drill = excluded.drill, format = excluded.format,
        updated_by = u, updated_on = v_at
      where qr_app.widget.query_report_id = p_id;
    end if;
  end loop;
  -- A widget whose view was removed stays in qr_app.widget unused (no DELETE here; the dashboards prompt cleans orphans up).

  update qr_app.query_report set views = p_views, default_view_id = p_default, version = version + 1, updated_by = u, updated_on = v_at where id = p_id
    returning * into r;
  perform qr_app.audit(case when r.scope_level = 'Template' then 'template' else 'query_report' end, p_id, 'Edit', u, v_at,
    jsonb_build_array(jsonb_build_object('field', 'Views', 'after', (select string_agg(e->>'name', ', ') from jsonb_array_elements(p_views) e))));
  return qr_app.report_json(r, p, u, g);
end $$;

-- Map widget: ZIP code -> coordinates for the seeded ZIPs (a prototype stand-in, plan 9.2). Reference data, no viewer context.
create or replace function public.qr_get_zip_locations(p_zips text[]) returns jsonb
language sql stable security definer set search_path = qr_app, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('zip', zip, 'city', city, 'state', state_cd, 'lat', latitude, 'lon', longitude)), '[]'::jsonb)
  from qr_app.zip_location where zip = any (p_zips)
$$;

-- Recent runs across the reports the viewer can see (Reports Directory: Latest and Recent Reports, Recently Run).
create or replace function public.qr_list_recent_runs(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'reportId', x.report_id, 'name', x.name, 'module', x.module, 'status', x.status,
      'startedOn', x.started_on, 'trigger', x.trigger, 'runBy', coalesce(qr_app.user_name(x.user_id), 'System'), 'rowCount', x.row_count,
      'fileName', x.file_ref) order by x.started_on desc, x.id desc)
    from (select l.*, r.name, r.module from qr_app.run_log l join qr_app.query_report r on r.id = l.report_id
          where r.deleted_on is null and r.scope_level <> 'Template' and l.trigger <> 'Preview' and qr_app.report_visible(r, p, g)
          order by l.started_on desc, l.id desc limit 100) x), '[]'::jsonb);
end $$;

-- Settings → System Settings → Queriosity (decision 97): CyberSoft roles only, reading and writing the same table the prototype
-- bar's switches use (qr_app.queriosity_settings). The bar keeps its own demo-convenience function.
create or replace function public.qr_save_queriosity_setting(p_ctx jsonb, p_region integer, p_key text, p_value boolean) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx); s qr_app.queriosity_settings;
begin
  if p.kind <> 'cybersoft' then perform qr_app.fail('QR403', 'Only CyberSoft roles change the Queriosity settings.'); end if;
  if p_key not in ('show_queriosity', 'chart_view', 'pivot_view') then perform qr_app.fail('QR422', 'Unknown setting.'); end if;
  insert into qr_app.queriosity_settings (region_id) values (p_region) on conflict (region_id) do nothing;
  update qr_app.queriosity_settings set
    show_queriosity = case when p_key = 'show_queriosity' then p_value else show_queriosity end,
    chart_view = case when p_key = 'chart_view' then p_value else chart_view end,
    pivot_view = case when p_key = 'pivot_view' then p_value else pivot_view end,
    updated_by = u, updated_on = v_at
  where region_id = p_region returning * into s;
  return to_jsonb(s);
end $$;

revoke execute on function public.qr_save_views(jsonb, text, jsonb, text), public.qr_get_zip_locations(text[]),
  public.qr_list_recent_runs(jsonb), public.qr_save_queriosity_setting(jsonb, integer, text, boolean) from public;
grant execute on function public.qr_save_views(jsonb, text, jsonb, text), public.qr_get_zip_locations(text[]),
  public.qr_list_recent_runs(jsonb), public.qr_save_queriosity_setting(jsonb, integer, text, boolean) to anon, authenticated;
