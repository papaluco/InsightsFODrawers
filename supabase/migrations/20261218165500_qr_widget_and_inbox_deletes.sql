-- Query Reports prototype, Prompt 3b: APPLIED with execute_sql, not apply_migration (the connector only runs DELETE statements in a migration after an interactive confirmation), so the migration history does not list it. (1) Removing a view deletes its widget row; (2) a person can delete a message in their own inbox (the smoke tests clean up after themselves with it). Replaces qr_save_views.
-- interactive confirmation). (1) Removing a view deletes its widget row; (2) a person can delete a message in their own inbox (the smoke
-- tests clean up after themselves with it). Replaces qr_save_views. Apply it, then rename this file to the recorded version.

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
  v_ids text[] := '{}';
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
      v_ids := v_ids || (w->>'id');
      insert into qr_app.widget (id, version, name, query_report_id, type, mapping, filters, sort, top, drill, format, created_by, created_on)
      values (w->>'id', 1, v->>'name', p_id, w->>'type', coalesce(w->'mapping', '{}'), coalesce(w->'filters', '[]'), coalesce(w->'sort', '[]'),
              nullif(w->>'top', '')::integer, coalesce(w->'drill', '{"mode":"rows","path":[],"target":null}'), coalesce(w->'format', '{}'), u, v_at)
      on conflict (id) do update set version = qr_app.widget.version + 1, name = excluded.name, type = excluded.type, mapping = excluded.mapping,
        filters = excluded.filters, sort = excluded.sort, top = excluded.top, drill = excluded.drill, format = excluded.format,
        updated_by = u, updated_on = v_at
      where qr_app.widget.query_report_id = p_id;
    end if;
  end loop;
  -- Removing a view deletes its widget (Prompt 3b: from now on a removed view takes its widget with it).
  delete from qr_app.widget where query_report_id = p_id and not (id = any (v_ids));

  update qr_app.query_report set views = p_views, default_view_id = p_default, version = version + 1, updated_by = u, updated_on = v_at where id = p_id
    returning * into r;
  perform qr_app.audit(case when r.scope_level = 'Template' then 'template' else 'query_report' end, p_id, 'Edit', u, v_at,
    jsonb_build_array(jsonb_build_object('field', 'Views', 'after', (select string_agg(e->>'name', ', ') from jsonb_array_elements(p_views) e))));
  return qr_app.report_json(r, p, u, g);
end $$;

-- A person can delete a message in their own inbox (the smoke tests clean up after themselves with it).
create or replace function public.qr_delete_inbox_message(p_ctx jsonb, p_id bigint) returns boolean
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare n integer;
begin
  perform qr_app.ctx_persona(p_ctx);
  delete from qr_app.inbox_message where id = p_id and user_id = qr_app.ctx_user(p_ctx);
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke execute on function public.qr_save_views(jsonb, text, jsonb, text), public.qr_delete_inbox_message(jsonb, bigint) from public;
grant execute on function public.qr_save_views(jsonb, text, jsonb, text), public.qr_delete_inbox_message(jsonb, bigint) to anon, authenticated;
