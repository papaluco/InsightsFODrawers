-- Query Reports prototype, Prompt 2a: saved objects are read and written through database functions in qr_app
-- (PO decision: no schema exposure). Brief: "Saved object definitions", "Screens: SchoolCafé Query Reports"; feature-notes
-- "Permission model".
--
-- PROTOTYPE AUTH: there is no real authentication. Every function takes a context { persona, userId, regionId, at }
-- from the caller and enforces the permission model against it. That is the same trust level as the browser-side
-- checks (feature-notes "Query safety in the prototype"): production derives the context from the signed-in user.
--
-- Rules (mirror src/features/queryReports/access/access.ts; a live smoke test checks they agree):
--   View   run saved reports (visible: the district's reports; CyberSoft roles also see Global ones)
--   Create + New, build and save new Visual reports, Clone; also edit and delete reports the user OWNS (Visual only)
--   Edit   change anyone's saved report in the district; SQL mode
--   Delete delete anyone's report in the district
--   Customer Support: everything, in every district. Templates: Customer Support only (publish, edit, delete).
-- Every write goes to qr_app.audit_log. Nothing is ever hard-deleted (deleted_on).
-- Errors carry SQLSTATE QR403 (forbidden), QR404 (not found), QR409 (conflict), QR422 (invalid).

create sequence if not exists qr_app.report_id_seq start 100;
alter table qr_app.query_report_favorite add column if not exists starred boolean not null default true;

-- ---------------------------------------------------------------------------------------------
-- Personas (permission model)
-- ---------------------------------------------------------------------------------------------
create table if not exists qr_app.persona (
  id                   text primary key,
  kind                 text not null check (kind in ('district', 'cybersoft')),
  can_view             boolean not null default false,
  can_create           boolean not null default false,
  can_edit             boolean not null default false,
  can_delete           boolean not null default false,
  can_manage_templates boolean not null default false
);

insert into qr_app.persona (id, kind, can_view, can_create, can_edit, can_delete, can_manage_templates) values
  ('district-view',    'district',  true, false, false, false, false),
  ('district-editor',  'district',  true, true,  false, false, false),
  ('district-it',      'district',  true, true,  true,  true,  false),
  ('customer-support', 'cybersoft', true, true,  true,  true,  true),
  ('platform-admin',   'cybersoft', true, true,  true,  true,  false),
  ('module-pm',        'cybersoft', true, false, false, false, false)
on conflict (id) do update set kind = excluded.kind, can_view = excluded.can_view, can_create = excluded.can_create,
  can_edit = excluded.can_edit, can_delete = excluded.can_delete, can_manage_templates = excluded.can_manage_templates;

-- ---------------------------------------------------------------------------------------------
-- Helpers (not exposed)
-- ---------------------------------------------------------------------------------------------
create or replace function qr_app.fail(p_code text, p_msg text) returns void
language plpgsql as $$ begin raise exception '%', p_msg using errcode = p_code; end $$;

create or replace function qr_app.ctx_persona(p_ctx jsonb) returns qr_app.persona
language plpgsql stable as $$
declare p qr_app.persona;
begin
  select * into p from qr_app.persona where id = p_ctx->>'persona';
  if not found then perform qr_app.fail('QR403', 'Unknown persona.'); end if;
  return p;
end $$;

create or replace function qr_app.ctx_user(p_ctx jsonb) returns integer language sql immutable as $$ select (p_ctx->>'userId')::integer $$;
create or replace function qr_app.ctx_region(p_ctx jsonb) returns integer language sql immutable as $$ select (p_ctx->>'regionId')::integer $$;
create or replace function qr_app.ctx_at(p_ctx jsonb) returns timestamptz language sql stable as $$ select coalesce((p_ctx->>'at')::timestamptz, now()) $$;

create or replace function qr_app.audit(p_type text, p_id text, p_action text, p_actor integer, p_at timestamptz, p_changes jsonb)
returns void language sql as $$
  insert into qr_app.audit_log (entity_type, entity_id, action, actor_user_id, at, changes) values (p_type, p_id, p_action, p_actor, p_at, p_changes)
$$;

create or replace function qr_app.user_name(p_user integer) returns text language sql stable as $$
  select nullif(btrim(coalesce("FirstName", '') || ' ' || coalesce("LastName", '')), '') from qr_demo."NF_User" where "UserId" = p_user
$$;

-- Visibility: Templates (published, or any for template managers); the district's reports; Global ones for CyberSoft roles.
create or replace function qr_app.report_visible(r qr_app.query_report, p qr_app.persona, p_region integer) returns boolean
language sql stable as $$
  select p.can_view and r.deleted_on is null and (
    case
      when r.scope_level = 'Template' then p.can_manage_templates
        or exists (select 1 from qr_app.template t where t.report_id = r.id and t.status = 'Published')
      when r.scope_level = 'Global' then p.kind = 'cybersoft'
      else p.kind = 'cybersoft' or r.region_ids @> array[p_region]
    end)
$$;

-- Edit pencil: Edit changes anyone's report in the district; Create changes the user's own Visual reports.
create or replace function qr_app.can_edit_report(r qr_app.query_report, p qr_app.persona, p_user integer, p_region integer) returns boolean
language sql stable as $$
  select case
    when r.scope_level = 'Template' then p.can_manage_templates
    when p.kind <> 'cybersoft' and not (r.region_ids @> array[p_region]) then false
    when p.can_edit then true
    else p.can_create and r.owner_user_id = p_user and r.mode = 'Visual'
  end
$$;

create or replace function qr_app.can_delete_report(r qr_app.query_report, p qr_app.persona, p_user integer, p_region integer) returns boolean
language sql stable as $$
  select case
    when r.scope_level = 'Template' then p.can_manage_templates
    when p.kind <> 'cybersoft' and not (r.region_ids @> array[p_region]) then false
    when p.can_delete then true
    else p.can_create and r.owner_user_id = p_user
  end
$$;

-- The list/detail shape the UI reads (camelCase).
create or replace function qr_app.report_json(r qr_app.query_report, p qr_app.persona, p_user integer, p_region integer) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', r.id, 'version', r.version, 'name', r.name, 'description', r.description, 'product', r.product,
    'scopeLevel', r.scope_level, 'regionIds', to_jsonb(r.region_ids), 'ownerUserId', r.owner_user_id,
    'ownerName', qr_app.user_name(r.owner_user_id), 'module', r.module, 'database', r.database, 'mode', r.mode,
    'visual', r.visual, 'sqlText', r.sql_text, 'parameters', r.parameters, 'views', r.views,
    'defaultViewId', r.default_view_id, 'pdfTemplateId', r.pdf_template_id, 'templateOrigin', r.template_origin,
    'dependencies', r.dependencies, 'health', r.health,
    'createdBy', r.created_by, 'createdByName', qr_app.user_name(r.created_by), 'createdOn', r.created_on,
    'updatedBy', r.updated_by, 'updatedByName', qr_app.user_name(r.updated_by), 'updatedOn', r.updated_on,
    'isFavorite', exists (select 1 from qr_app.query_report_favorite f where f.report_id = r.id and f.user_id = p_user and f.starred),
    'lastRun', (select max(l.started_on) from qr_app.run_log l where l.report_id = r.id and l.trigger <> 'Preview'),
    'scheduled', coalesce((select s.enabled from qr_app.schedule s where s.report_id = r.id), false),
    'schedule', (select to_jsonb(s) - 'report_id' from qr_app.schedule s where s.report_id = r.id and s.enabled),
    'distributedMethods', coalesce((
      select jsonb_agg(m order by m) from (
        select 'Email' as m from qr_app.distribution d where d.report_id = r.id and d.enabled and d.email is not null
        union all select 'Inbox' from qr_app.distribution d where d.report_id = r.id and d.enabled and d.inbox is not null
        union all select case when d.ftp->>'type' = 'SFTP' then 'SFTP' else 'FTP' end
          from qr_app.distribution d where d.report_id = r.id and d.enabled and d.ftp is not null) x), '[]'::jsonb),
    'canEdit', qr_app.can_edit_report(r, p, p_user, p_region),
    'canDelete', qr_app.can_delete_report(r, p, p_user, p_region),
    'templateStatus', (select t.status from qr_app.template t where t.report_id = r.id),
    'templateVersion', (select t.published_version from qr_app.template t where t.report_id = r.id),
    'copies', case when r.scope_level = 'Template'
      then (select count(*) from qr_app.query_report c where c.deleted_on is null and c.template_origin->>'templateId' = r.id) end
  )
$$;

-- ---------------------------------------------------------------------------------------------
-- Read
-- ---------------------------------------------------------------------------------------------
create or replace function public.qr_list_reports(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); u integer := qr_app.ctx_user(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return coalesce((
    select jsonb_agg(qr_app.report_json(r, p, u, g) order by lower(r.name))
    from qr_app.query_report r
    where r.deleted_on is null and r.scope_level in ('District', 'Mine', 'Global')
      and qr_app.report_visible(r, p, g)
      and (r.region_ids @> array[g] or r.scope_level = 'Global')), '[]'::jsonb);
end $$;

create or replace function public.qr_list_templates(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); u integer := qr_app.ctx_user(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return coalesce((
    select jsonb_agg(qr_app.report_json(r, p, u, g) order by lower(r.name))
    from qr_app.query_report r
    where r.deleted_on is null and r.scope_level = 'Template' and qr_app.report_visible(r, p, g)), '[]'::jsonb);
end $$;

create or replace function public.qr_get_report(p_ctx jsonb, p_id text) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); u integer := qr_app.ctx_user(p_ctx); g integer := qr_app.ctx_region(p_ctx);
        r qr_app.query_report;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, g) then perform qr_app.fail('QR404', 'This report was not found, or you do not have access to it.'); end if;
  return qr_app.report_json(r, p, u, g);
end $$;

-- Users in the district (Owner filter and Save drawer).
create or replace function public.qr_list_district_users(p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = qr_app, pg_temp as $$
declare p qr_app.persona := qr_app.ctx_persona(p_ctx); g integer := qr_app.ctx_region(p_ctx);
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('userId', "UserId", 'name', btrim(coalesce("FirstName", '') || ' ' || coalesce("LastName", '')),
                                        'active', "UserStatusId" = 1) order by "LastName", "FirstName")
    from qr_demo."NF_User" where "RegionId" = g), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Write
-- ---------------------------------------------------------------------------------------------
create or replace function qr_app.unique_name_ok(p_name text, p_scope text, p_regions integer[], p_except text) returns boolean
language sql stable as $$
  select not exists (
    select 1 from qr_app.query_report x
    where x.deleted_on is null and x.id <> coalesce(p_except, '') and lower(x.name) = lower(p_name)
      and ((p_scope = 'Template' and x.scope_level = 'Template')
        or (p_scope = 'Global' and x.scope_level = 'Global')
        or (p_scope in ('District', 'Mine') and x.scope_level in ('District', 'Mine') and x.region_ids && p_regions)))
$$;

create or replace function public.qr_save_report(p_ctx jsonb, p_report jsonb) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_id text := nullif(p_report->>'id', '');
  v_name text := btrim(coalesce(p_report->>'name', ''));
  v_desc text := nullif(btrim(coalesce(p_report->>'description', '')), '');
  v_mode text := p_report->>'mode';
  v_module text := p_report->>'module';
  v_is_tpl boolean := coalesce(p_report->>'scopeLevel', '') = 'Template';
  v_owner integer;
  v_regions integer[];
  v_scope text;
  cur qr_app.query_report;
  v_new qr_app.query_report;
  v_changes jsonb := '[]'::jsonb;
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to view Query Reports.'); end if;
  if v_name = '' then perform qr_app.fail('QR422', 'Name is required.'); end if;
  if char_length(v_name) > 200 then perform qr_app.fail('QR422', 'Name can be up to 200 characters.'); end if;
  if v_desc is not null and char_length(v_desc) > 250 then perform qr_app.fail('QR422', 'Description can be up to 250 characters.'); end if;
  if v_module not in ('System', 'DataExchange') then perform qr_app.fail('QR422', 'Pick a module.'); end if;
  if v_mode not in ('Visual', 'SQL') then perform qr_app.fail('QR422', 'Mode must be Visual or SQL.'); end if;
  if v_mode = 'Visual' and (p_report->'visual') is null then perform qr_app.fail('QR422', 'A Visual report needs a configuration.'); end if;
  if v_mode = 'SQL' and btrim(coalesce(p_report->>'sqlText', '')) = '' then perform qr_app.fail('QR422', 'An SQL report needs SQL.'); end if;
  if v_mode = 'SQL' and not p.can_edit then perform qr_app.fail('QR403', 'SQL mode needs the Edit permission.'); end if;

  if v_id is null then
    -- Create
    if v_is_tpl then
      if not p.can_manage_templates then perform qr_app.fail('QR403', 'Only Customer Support can create templates.'); end if;
      v_scope := 'Template'; v_regions := '{}';
    else
      if not p.can_create then perform qr_app.fail('QR403', 'You do not have permission to create Query Reports.'); end if;
      if p.kind = 'cybersoft' then
        v_regions := coalesce(array(select jsonb_array_elements_text(p_report->'regionIds')::integer), '{}');
        if cardinality(v_regions) = 0 and coalesce((p_report->>'allDistricts')::boolean, false) = false then v_regions := array[g]; end if;
      else
        v_regions := array[g];
      end if;
      v_scope := case when cardinality(v_regions) = 1 then 'District' else 'Global' end;
    end if;
    v_owner := coalesce((p_report->>'ownerUserId')::integer, u);
    if not exists (select 1 from qr_demo."NF_User" where "UserId" = v_owner) then perform qr_app.fail('QR422', 'The owner is not a user.'); end if;
    if not qr_app.unique_name_ok(v_name, v_scope, v_regions, null) then
      perform qr_app.fail('QR409', 'A report named "' || v_name || '" already exists. Names must be unique within the district.');
    end if;
    v_id := case when v_is_tpl then 'tpl_' else 'qr_' end || lpad(nextval('qr_app.report_id_seq')::text, 4, '0');
    insert into qr_app.query_report (id, version, name, description, product, scope_level, region_ids, owner_user_id, module, database, mode,
      visual, sql_text, parameters, views, default_view_id, template_origin, dependencies, health, created_by, created_on)
    values (v_id, 1, v_name, v_desc, case when v_scope = 'Global' then 'Global' else 'SchoolCafe' end, v_scope, v_regions, v_owner, v_module, 'System', v_mode,
      case when v_mode = 'Visual' then p_report->'visual' end, case when v_mode = 'SQL' then p_report->>'sqlText' end,
      coalesce(p_report->'parameters', '[]'), coalesce(p_report->'views', '[{"id":"v1","type":"table","name":"Table"}]'), 'v1',
      p_report->'templateOrigin', coalesce(p_report->'dependencies', '{"tables":[],"columns":[]}'),
      jsonb_build_object('status', 'Healthy', 'checkedOn', v_at, 'issues', '[]'::jsonb), u, v_at)
    returning * into v_new;
    if v_is_tpl then insert into qr_app.template (report_id, status) values (v_id, 'Draft'); end if;
    perform qr_app.audit(case when v_is_tpl then 'template' else 'query_report' end, v_id, 'Add', u, v_at,
      jsonb_build_array(jsonb_build_object('field', 'name', 'before', null, 'after', v_name)));
  else
    -- Update
    select * into cur from qr_app.query_report where id = v_id and deleted_on is null;
    if not found or not qr_app.report_visible(cur, p, g) then perform qr_app.fail('QR404', 'This report was not found, or you do not have access to it.'); end if;
    if not qr_app.can_edit_report(cur, p, u, g) then perform qr_app.fail('QR403', 'You do not have permission to change this report.'); end if;
    if p_report ? 'expectedVersion' and (p_report->>'expectedVersion')::integer <> cur.version then
      perform qr_app.fail('QR409', 'Someone else saved this report after you opened it. Reload it to see their changes.');
    end if;
    if cur.mode = 'SQL' and v_mode = 'Visual' then perform qr_app.fail('QR422', 'A report can''t go back from SQL to Visual mode.'); end if;
    v_owner := coalesce((p_report->>'ownerUserId')::integer, cur.owner_user_id);
    if v_owner <> cur.owner_user_id and not exists (select 1 from qr_demo."NF_User" where "UserId" = v_owner) then
      perform qr_app.fail('QR422', 'The owner is not a user.');
    end if;
    if not qr_app.unique_name_ok(v_name, cur.scope_level, cur.region_ids, cur.id) then
      perform qr_app.fail('QR409', 'A report named "' || v_name || '" already exists. Names must be unique within the district.');
    end if;
    if v_name <> cur.name then v_changes := v_changes || jsonb_build_object('field', 'name', 'before', cur.name, 'after', v_name); end if;
    if v_desc is distinct from cur.description then v_changes := v_changes || jsonb_build_object('field', 'description', 'before', cur.description, 'after', v_desc); end if;
    if v_owner <> cur.owner_user_id then
      v_changes := v_changes || jsonb_build_object('field', 'owner', 'before', qr_app.user_name(cur.owner_user_id), 'after', qr_app.user_name(v_owner));
    end if;
    if v_module <> cur.module then v_changes := v_changes || jsonb_build_object('field', 'module', 'before', cur.module, 'after', v_module); end if;
    if v_mode <> cur.mode then v_changes := v_changes || jsonb_build_object('field', 'mode', 'before', cur.mode, 'after', v_mode); end if;
    if v_mode = 'Visual' and (p_report->'visual') is distinct from cur.visual then
      v_changes := v_changes || jsonb_build_object('field', 'configuration', 'before', cur.visual, 'after', p_report->'visual');
    end if;
    if v_mode = 'SQL' and (p_report->>'sqlText') is distinct from cur.sql_text then
      v_changes := v_changes || jsonb_build_object('field', 'sql', 'before', cur.sql_text, 'after', p_report->>'sqlText');
    end if;
    if (p_report->'parameters') is not null and (p_report->'parameters') is distinct from cur.parameters then
      v_changes := v_changes || jsonb_build_object('field', 'parameters', 'before', cur.parameters, 'after', p_report->'parameters');
    end if;
    update qr_app.query_report set
      version = cur.version + 1, name = v_name, description = v_desc, owner_user_id = v_owner, module = v_module, mode = v_mode,
      visual = case when v_mode = 'Visual' then p_report->'visual' end, sql_text = case when v_mode = 'SQL' then p_report->>'sqlText' end,
      parameters = coalesce(p_report->'parameters', cur.parameters), views = coalesce(p_report->'views', cur.views),
      dependencies = coalesce(p_report->'dependencies', cur.dependencies),
      health = jsonb_build_object('status', 'Healthy', 'checkedOn', v_at, 'issues', '[]'::jsonb),
      updated_by = u, updated_on = v_at
    where id = v_id returning * into v_new;
    perform qr_app.audit(case when cur.scope_level = 'Template' then 'template' else 'query_report' end, v_id, 'Edit', u, v_at, v_changes);
  end if;
  return qr_app.report_json(v_new, p, u, g);
end $$;

create or replace function public.qr_clone_report(p_ctx jsonb, p_id text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  src qr_app.query_report;
  v_new qr_app.query_report;
  v_name text;
  v_n integer := 1;
  v_id text;
  v_origin jsonb;
begin
  select * into src from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(src, p, g) then perform qr_app.fail('QR404', 'This report was not found, or you do not have access to it.'); end if;
  if not p.can_create then perform qr_app.fail('QR403', 'You do not have permission to clone reports.'); end if;
  if src.mode = 'SQL' and not p.can_edit then
    perform qr_app.fail('QR403', 'Cloning an SQL-mode report needs the Edit permission, because you could not change the copy.');
  end if;
  v_name := 'Copy of ' || src.name;
  while not qr_app.unique_name_ok(v_name, 'District', array[g], null) loop
    v_n := v_n + 1;
    v_name := 'Copy of ' || src.name || ' (' || v_n || ')';
  end loop;
  v_origin := case when src.scope_level = 'Template'
    then jsonb_build_object('templateId', src.id, 'version', (select t.published_version from qr_app.template t where t.report_id = src.id))
    else src.template_origin end;
  v_id := 'qr_' || lpad(nextval('qr_app.report_id_seq')::text, 4, '0');
  insert into qr_app.query_report (id, version, name, description, product, scope_level, region_ids, owner_user_id, module, database, mode,
    visual, sql_text, parameters, views, default_view_id, template_origin, dependencies, health, created_by, created_on)
  values (v_id, 1, v_name, src.description, 'SchoolCafe', 'District', array[g], u, src.module, src.database, src.mode,
    src.visual, src.sql_text, src.parameters, src.views, src.default_view_id, v_origin, src.dependencies,
    jsonb_build_object('status', 'Healthy', 'checkedOn', v_at, 'issues', '[]'::jsonb), u, v_at)
  returning * into v_new;
  perform qr_app.audit('query_report', v_id, 'Add', u, v_at,
    jsonb_build_array(jsonb_build_object('field', 'name', 'before', null, 'after', v_name),
                      jsonb_build_object('field', 'clonedFrom', 'before', null, 'after', src.name || ' (' || src.id || ')')));
  return qr_app.report_json(v_new, p, u, g);
end $$;

create or replace function public.qr_delete_report(p_ctx jsonb, p_id text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  r qr_app.query_report;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, g) then perform qr_app.fail('QR404', 'This report was not found, or you do not have access to it.'); end if;
  if not qr_app.can_delete_report(r, p, u, g) then perform qr_app.fail('QR403', 'You do not have permission to delete this report.'); end if;
  update qr_app.query_report set deleted_on = v_at, updated_by = u, updated_on = v_at where id = p_id;
  perform qr_app.audit(case when r.scope_level = 'Template' then 'template' else 'query_report' end, p_id, 'Delete', u, v_at,
    jsonb_build_array(jsonb_build_object('field', 'name', 'before', r.name, 'after', null)));
  return jsonb_build_object('id', p_id, 'deleted', true);
end $$;

-- Star / unstar. Stored as a flag (starred) rather than deleting the row, so the migration and the function stay non-destructive.
create or replace function public.qr_toggle_favorite(p_ctx jsonb, p_id text) returns boolean
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  r qr_app.query_report;
  v_on boolean;
begin
  select * into r from qr_app.query_report where id = p_id and deleted_on is null;
  if not found or not qr_app.report_visible(r, p, g) then perform qr_app.fail('QR404', 'This report was not found, or you do not have access to it.'); end if;
  insert into qr_app.query_report_favorite (user_id, report_id, starred) values (u, p_id, true)
  on conflict (user_id, report_id) do update set starred = not qr_app.query_report_favorite.starred
  returning starred into v_on;
  return v_on;
end $$;

-- Publish and unpublish a template (Customer Support). Publishing bumps the published version (A5).
create or replace function public.qr_set_template_status(p_ctx jsonb, p_id text, p_status text) returns jsonb
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  g integer := qr_app.ctx_region(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  r qr_app.query_report;
  v_version integer;
begin
  if not p.can_manage_templates then perform qr_app.fail('QR403', 'Only Customer Support can publish templates.'); end if;
  if p_status not in ('Draft', 'Published') then perform qr_app.fail('QR422', 'Status must be Draft or Published.'); end if;
  select * into r from qr_app.query_report where id = p_id and scope_level = 'Template' and deleted_on is null;
  if not found then perform qr_app.fail('QR404', 'Template not found.'); end if;
  if p_status = 'Published' then
    select coalesce(published_version, 0) + 1 into v_version from qr_app.template where report_id = p_id;
    update qr_app.template set status = 'Published', published_version = v_version, published_by = u, published_on = v_at where report_id = p_id;
    insert into qr_app.template_version (report_id, version, snapshot, published_by, published_on) values (p_id, v_version, to_jsonb(r), u, v_at);
    perform qr_app.audit('template', p_id, 'Publish', u, v_at, jsonb_build_array(jsonb_build_object('field', 'version', 'before', v_version - 1, 'after', v_version)));
  else
    update qr_app.template set status = 'Draft' where report_id = p_id;
    perform qr_app.audit('template', p_id, 'Unpublish', u, v_at, '[]'::jsonb);
  end if;
  select * into r from qr_app.query_report where id = p_id;
  return qr_app.report_json(r, p, u, g);
end $$;

-- Run log (brief: "Log the run", layer 5). Previews are not logged; runs and blocked attempts are.
create or replace function public.qr_log_run(p_ctx jsonb, p_run jsonb) returns bigint
language plpgsql security definer set search_path = qr_app, pg_temp as $$
declare
  p qr_app.persona := qr_app.ctx_persona(p_ctx);
  u integer := qr_app.ctx_user(p_ctx);
  v_at timestamptz := qr_app.ctx_at(p_ctx);
  v_id bigint;
begin
  if not p.can_view then perform qr_app.fail('QR403', 'You do not have permission to run Query Reports.'); end if;
  insert into qr_app.run_log (report_id, user_id, region_ids, trigger, status, started_on, finished_on, row_count, truncated,
    duration_ms, sql_display, sql_executed, error, contains_pii)
  values (nullif(p_run->>'reportId', ''), u, coalesce(array(select jsonb_array_elements_text(p_run->'regionIds')::integer), '{}'),
    coalesce(p_run->>'trigger', 'Manual'), p_run->>'status', v_at, v_at + make_interval(secs => coalesce((p_run->>'durationMs')::numeric, 0) / 1000.0),
    (p_run->>'rowCount')::integer, coalesce((p_run->>'truncated')::boolean, false), (p_run->>'durationMs')::numeric::integer,
    p_run->>'sqlDisplay', p_run->>'sqlExecuted', p_run->>'error', coalesce((p_run->>'containsPii')::boolean, false))
  returning id into v_id;
  return v_id;
end $$;

revoke execute on all functions in schema qr_app from public;
revoke execute on function public.qr_list_reports(jsonb), public.qr_list_templates(jsonb), public.qr_get_report(jsonb, text),
  public.qr_list_district_users(jsonb), public.qr_save_report(jsonb, jsonb), public.qr_clone_report(jsonb, text),
  public.qr_delete_report(jsonb, text), public.qr_toggle_favorite(jsonb, text), public.qr_set_template_status(jsonb, text, text),
  public.qr_log_run(jsonb, jsonb) from public;
grant execute on function public.qr_list_reports(jsonb), public.qr_list_templates(jsonb), public.qr_get_report(jsonb, text),
  public.qr_list_district_users(jsonb), public.qr_save_report(jsonb, jsonb), public.qr_clone_report(jsonb, text),
  public.qr_delete_report(jsonb, text), public.qr_toggle_favorite(jsonb, text), public.qr_set_template_status(jsonb, text, text),
  public.qr_log_run(jsonb, jsonb) to anon, authenticated;
