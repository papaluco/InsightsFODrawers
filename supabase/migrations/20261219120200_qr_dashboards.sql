-- Query Reports prototype, Prompt 5: Global dashboards (brief D1-D4, "Saved object definitions": Dashboard, Widget).
-- Every function checks qr_app.require_admin(ctx, 'global-dashboards'), so only Customer Support and Platform admin can use them
-- (the database enforces it, not just the SC Admin menu). A dashboard is a row of qr_app.dashboard (layout = rows of cells on a 12-column
-- grid: { span, widgetId, title? }); a widget is a row of qr_app.widget over a Query Report (the same widgets saved as chart views).
-- Deleting a dashboard is soft (deleted_on). Applied with execute_sql and recorded in the history by hand.

create sequence if not exists qr_app.dashboard_id_seq start 100;

create or replace function qr_app.dashboard_json(d qr_app.dashboard) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', d.id, 'version', d.version, 'name', d.name, 'description', d.description, 'product', d.product,
    'scope', jsonb_build_object('level', d.scope_level, 'regionIds', to_jsonb(d.region_ids), 'ownerUserId', d.owner_user_id),
    'ownerName', qr_app.user_name(d.owner_user_id), 'module', d.module, 'filters', d.filters, 'layout', d.layout, 'refresh', d.refresh, 'pdf', d.pdf,
    'createdOn', d.created_on, 'updatedOn', coalesce(d.updated_on, d.created_on), 'updatedByName', qr_app.user_name(coalesce(d.updated_by, d.created_by)),
    'lastRefreshedOn', d.last_refreshed_on,
    'widgetCount', (select count(*) from jsonb_array_elements(coalesce(d.layout->'rows', '[]'::jsonb)) r, jsonb_array_elements(r->'cells') c)
  )
$$;

create or replace function public.qr_admin_dashboards(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  return coalesce((select jsonb_agg(qr_app.dashboard_json(d) order by d.name) from qr_app.dashboard d where d.deleted_on is null and d.scope_level = 'Global'), '[]'::jsonb);
end $$;

-- One dashboard with the widgets it places and the Query Reports behind them (what the browser needs to build each widget's SQL).
create or replace function public.qr_admin_get_dashboard(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare d qr_app.dashboard; v_ids text[];
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  select * into d from qr_app.dashboard where id = p_id and deleted_on is null and scope_level = 'Global';
  if not found then perform qr_app.fail('QR404', 'Dashboard not found.'); end if;
  select coalesce(array_agg(distinct c->>'widgetId'), '{}') into v_ids from jsonb_array_elements(coalesce(d.layout->'rows', '[]'::jsonb)) r, jsonb_array_elements(r->'cells') c;
  return jsonb_build_object(
    'dashboard', qr_app.dashboard_json(d),
    'widgets', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'version', w.version, 'type', w.type, 'name', w.name, 'queryReportId', w.query_report_id,
        'mapping', w.mapping, 'filters', w.filters, 'sort', w.sort, 'top', w.top, 'drill', w.drill, 'format', w.format)) from qr_app.widget w where w.id = any (v_ids)), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'module', r.module, 'mode', r.mode, 'scopeLevel', r.scope_level, 'regionIds', to_jsonb(r.region_ids),
        'visual', r.visual, 'sqlText', r.sql_text, 'parameters', r.parameters, 'ownerName', qr_app.user_name(r.owner_user_id), 'health', r.health->>'status'))
      from qr_app.query_report r where r.deleted_on is null and r.id in (select w.query_report_id from qr_app.widget w where w.id = any (v_ids))), '[]'::jsonb));
end $$;

-- D4: every saved chart, pivot and number-card view of a Query Report, for the widget picker.
create or replace function public.qr_admin_widget_views(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'version', w.version, 'type', w.type, 'name', w.name, 'queryReportId', w.query_report_id,
      'reportName', r.name, 'module', r.module, 'scopeLevel', r.scope_level, 'mapping', w.mapping, 'filters', w.filters, 'sort', w.sort, 'top', w.top, 'drill', w.drill, 'format', w.format) order by r.name, w.name)
    from qr_app.widget w join qr_app.query_report r on r.id = w.query_report_id where r.deleted_on is null and r.scope_level <> 'Template'
      and exists (select 1 from jsonb_array_elements(coalesce(r.views, '[]'::jsonb)) v where v->'widget'->>'id' = w.id)), '[]'::jsonb);
end $$;

create or replace function public.qr_admin_save_dashboard(p_ctx jsonb, p_dashboard jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_id text := nullif(p_dashboard->>'id', ''); v_name text := btrim(coalesce(p_dashboard->>'name', ''));
  v_layout jsonb := coalesce(p_dashboard->'layout', '{"columns":12,"rows":[]}'::jsonb);
  cur qr_app.dashboard; r jsonb; v_sum integer; v_new qr_app.dashboard; v_missing text;
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  if v_name = '' then perform qr_app.fail('QR422', 'Give the dashboard a name.'); end if;
  if exists (select 1 from qr_app.dashboard d where d.deleted_on is null and d.scope_level = 'Global' and lower(d.name) = lower(v_name) and d.id is distinct from v_id) then
    perform qr_app.fail('QR409', 'A Global dashboard named "' || v_name || '" already exists.');
  end if;
  for r in select * from jsonb_array_elements(coalesce(v_layout->'rows', '[]'::jsonb)) loop
    select coalesce(sum((c->>'span')::integer), 0) into v_sum from jsonb_array_elements(r->'cells') c;
    if v_sum > 12 or exists (select 1 from jsonb_array_elements(r->'cells') c where (c->>'span')::integer < 1) then perform qr_app.fail('QR422', 'A row holds at most 12 columns.'); end if;
  end loop;
  select string_agg(distinct c->>'widgetId', ', ') into v_missing from jsonb_array_elements(coalesce(v_layout->'rows', '[]'::jsonb)) rr, jsonb_array_elements(rr->'cells') c
    where not exists (select 1 from qr_app.widget w where w.id = c->>'widgetId');
  if v_missing is not null then perform qr_app.fail('QR422', 'These widgets no longer exist: ' || v_missing); end if;

  if v_id is null then
    v_id := 'd_' || lpad(nextval('qr_app.dashboard_id_seq')::text, 4, '0');
    insert into qr_app.dashboard (id, version, name, description, product, scope_level, region_ids, owner_user_id, module, filters, layout, refresh, pdf, created_by, created_on)
    values (v_id, 1, v_name, nullif(btrim(coalesce(p_dashboard->>'description', '')), ''), 'Global', 'Global', '{}', u, nullif(p_dashboard->>'module', ''),
            coalesce(p_dashboard->'filters', '[]'::jsonb), v_layout, coalesce(p_dashboard->'refresh', '{"autoMinutes":15,"cacheMinutes":5}'::jsonb),
            coalesce(p_dashboard->'pdf', '{"templateId":"cybersoft-default","orientation":"landscape"}'::jsonb), u, v_at)
    returning * into v_new;
    perform qr_app.audit('dashboard', v_id, 'Add', u, v_at, jsonb_build_array(jsonb_build_object('field', 'name', 'after', v_name)));
  else
    select * into cur from qr_app.dashboard where id = v_id and deleted_on is null and scope_level = 'Global';
    if not found then perform qr_app.fail('QR404', 'Dashboard not found.'); end if;
    if (p_dashboard->>'expectedVersion') is not null and (p_dashboard->>'expectedVersion')::integer <> cur.version then
      perform qr_app.fail('QR409', 'Someone else changed this dashboard. Reload it to see their changes.');
    end if;
    update qr_app.dashboard set version = cur.version + 1, name = v_name, description = nullif(btrim(coalesce(p_dashboard->>'description', '')), ''),
      module = nullif(p_dashboard->>'module', ''), filters = coalesce(p_dashboard->'filters', cur.filters), layout = v_layout, updated_by = u, updated_on = v_at
    where id = v_id returning * into v_new;
    perform qr_app.audit('dashboard', v_id, 'Edit', u, v_at, jsonb_build_array(
      jsonb_build_object('field', 'name', 'before', cur.name, 'after', v_name),
      jsonb_build_object('field', 'layout', 'before', jsonb_array_length(coalesce(cur.layout->'rows', '[]'::jsonb)) || ' rows', 'after', jsonb_array_length(coalesce(v_layout->'rows', '[]'::jsonb)) || ' rows')));
  end if;
  return qr_app.dashboard_json(v_new);
end $$;

create or replace function public.qr_admin_clone_dashboard(p_ctx jsonb, p_id text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx); cur qr_app.dashboard; v_id text; v_name text; n integer := 1; v_new qr_app.dashboard;
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  select * into cur from qr_app.dashboard where id = p_id and deleted_on is null and scope_level = 'Global';
  if not found then perform qr_app.fail('QR404', 'Dashboard not found.'); end if;
  v_name := 'Copy of ' || cur.name;
  while exists (select 1 from qr_app.dashboard d where d.deleted_on is null and d.scope_level = 'Global' and lower(d.name) = lower(v_name)) loop
    n := n + 1; v_name := 'Copy of ' || cur.name || ' (' || n || ')';
  end loop;
  v_id := 'd_' || lpad(nextval('qr_app.dashboard_id_seq')::text, 4, '0');
  insert into qr_app.dashboard (id, version, name, description, product, scope_level, region_ids, owner_user_id, module, filters, layout, refresh, pdf, template_origin, created_by, created_on)
  values (v_id, 1, v_name, cur.description, cur.product, 'Global', '{}', u, cur.module, cur.filters, cur.layout, cur.refresh, cur.pdf, cur.template_origin, u, v_at)
  returning * into v_new;
  perform qr_app.audit('dashboard', v_id, 'Add', u, v_at, jsonb_build_array(jsonb_build_object('field', 'name', 'after', v_name), jsonb_build_object('field', 'copied from', 'after', cur.name)));
  return qr_app.dashboard_json(v_new);
end $$;

create or replace function public.qr_admin_delete_dashboard(p_ctx jsonb, p_id text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare u integer := qr_app.ctx_user(p_ctx); v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  update qr_app.dashboard set deleted_on = v_at, updated_by = u, updated_on = v_at where id = p_id and deleted_on is null and scope_level = 'Global';
  if not found then perform qr_app.fail('QR404', 'Dashboard not found.'); end if;
  perform qr_app.audit('dashboard', p_id, 'Delete', u, v_at, '[]'::jsonb);
  return jsonb_build_object('id', p_id, 'deleted', true);
end $$;

create or replace function public.qr_admin_dashboard_refreshed(p_ctx jsonb, p_id text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare v_at timestamptz := qr_app.ctx_at(p_ctx);
begin
  perform qr_app.require_admin(p_ctx, 'global-dashboards');
  update qr_app.dashboard set last_refreshed_on = v_at where id = p_id and deleted_on is null;
  return jsonb_build_object('lastRefreshedOn', v_at);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('qr_admin_dashboards', 'qr_admin_get_dashboard', 'qr_admin_widget_views', 'qr_admin_save_dashboard', 'qr_admin_clone_dashboard', 'qr_admin_delete_dashboard', 'qr_admin_dashboard_refreshed') loop
    execute format('revoke execute on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- The three seeded dashboards (Reset demo data restores them)
-- ---------------------------------------------------------------------------------------------
create or replace function qr_app.qr_seed_dashboards() returns void
language plpgsql set search_path = qr_app, pg_temp as $fn$
declare v_students jsonb := $j${"id":"v_students","type":"widget","name":"Students by district","widget":{"id":"w_gd_students","version":1,"type":"bar","mapping":{"x":{"field":"District"},"y":{"field":"Students enrolled","aggregate":"SUM","label":"Students enrolled"}},"filters":[],"sort":[{"by":"y","dir":"desc"}],"top":10,"drill":{"mode":"rows","path":[],"target":null},"format":{"title":"Students served by district","numberFormat":"number0","showLegend":true}}}$j$::jsonb;
begin
  -- The students-by-district bar is a saved view of "Districts by ZIP" (qr_0013), next to its map.
  update qr_app.query_report set views = views || jsonb_build_array(v_students) where id = 'qr_0013' and not exists (select 1 from jsonb_array_elements(views) v where v->>'id' = 'v_students');
  insert into qr_app.widget (id, version, name, query_report_id, type, mapping, filters, sort, top, drill, format, created_by, created_on)
  select 'w_gd_students', 1, 'Students by district', 'qr_0013', 'bar', v_students->'widget'->'mapping', '[]'::jsonb, v_students->'widget'->'sort', 10, v_students->'widget'->'drill', v_students->'widget'->'format', 1001, '2026-12-09T09:50:00Z'
  where exists (select 1 from qr_app.query_report where id = 'qr_0013') on conflict (id) do nothing;

  insert into qr_app.dashboard (id, version, name, description, product, scope_level, region_ids, owner_user_id, module, filters, layout, refresh, pdf, created_by, created_on, last_refreshed_on, deleted_on)
  values
  ('d_0001', 1, 'Data Exchange overview', 'Import runs, failures and exceptions across districts. The date range applies to the run charts; the errors card is always this week.', 'Global', 'Global', '{}', 1001, 'DataExchange',
   $j$[{"name":"DateRange","label":"Dates","type":"dateRange","semantic":"Date","default":{"smart":"Last30Days"},"appliesTo":["w_gd_runs_day","w_gd_fail_vendor"]},{"name":"District","label":"Districts","type":"multiSelect","semantic":"District","default":"all","appliesTo":"all"}]$j$::jsonb,
   $j${"columns":12,"rows":[{"cells":[{"span":4,"widgetId":"w_gd_errors"},{"span":8,"widgetId":"w_gd_fail_vendor"}]},{"cells":[{"span":7,"widgetId":"w_gd_runs_day"},{"span":5,"widgetId":"w_gd_exceptions"}]}]}$j$::jsonb,
   '{"autoMinutes":15,"cacheMinutes":5}'::jsonb, '{"templateId":"cybersoft-default","orientation":"landscape"}'::jsonb, 1001, '2026-12-09T10:00:00Z', null, null),
  ('d_0002', 1, 'Districts and licensing', 'Which modules districts have licensed, how many districts are active, and how many students they serve.', 'Global', 'Global', '{}', 1002, 'System',
   $j$[{"name":"District","label":"Districts","type":"multiSelect","semantic":"District","default":"all","appliesTo":"all"}]$j$::jsonb,
   $j${"columns":12,"rows":[{"cells":[{"span":4,"widgetId":"w_gd_active"},{"span":8,"widgetId":"w_gd_modules"}]},{"cells":[{"span":12,"widgetId":"w_gd_students"}]}]}$j$::jsonb,
   '{"autoMinutes":15,"cacheMinutes":5}'::jsonb, '{"templateId":"cybersoft-default","orientation":"landscape"}'::jsonb, 1002, '2026-12-09T10:10:00Z', null, null),
  ('d_0003', 1, 'Global presence', 'Where districts are, sized by students enrolled. Districts narrow the map; the dates apply to the run chart (the map data has no dates).', 'Global', 'Global', '{}', 1001, null,
   $j$[{"name":"DateRange","label":"Dates","type":"dateRange","semantic":"Date","default":{"smart":"Last30Days"},"appliesTo":"all"},{"name":"District","label":"Districts","type":"multiSelect","semantic":"District","default":"all","appliesTo":"all"}]$j$::jsonb,
   $j${"columns":12,"rows":[{"cells":[{"span":8,"widgetId":"w_seed_map"},{"span":4,"widgetId":"w_gd_runs_day","title":"Import runs per day"}]}]}$j$::jsonb,
   '{"autoMinutes":15,"cacheMinutes":5}'::jsonb, '{"templateId":"cybersoft-default","orientation":"landscape"}'::jsonb, 1001, '2026-12-09T10:20:00Z', null, null)
  on conflict (id) do update set version = 1, name = excluded.name, description = excluded.description, module = excluded.module, filters = excluded.filters, layout = excluded.layout,
    owner_user_id = excluded.owner_user_id, deleted_on = null, updated_by = null, updated_on = null, last_refreshed_on = null;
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
  perform qr_app.qr_seed_dashboard_reports();
  perform qr_app.qr_seed_admin();
  perform qr_app.qr_seed_admin_p5();
  perform qr_app.qr_seed_dashboards();
  return v_result;
end
$$;

select qr_app.qr_seed_dashboards();

-- qr_admin_widget_views was re-applied with each row carrying its report ({ id, name, module, mode, scopeLevel, regionIds, visual, sqlText, parameters,
-- ownerName, health }) so the picker can preview a view; see 20261219120010 and the applied database for the body.
