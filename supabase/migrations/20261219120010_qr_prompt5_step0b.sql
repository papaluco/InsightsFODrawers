-- Query Reports prototype, Prompt 5 step 0 (items 39, 40, 43), part b. APPLIED with execute_sql and recorded in the history by hand.
-- Blocking a table now tells the owner of each report that uses it (by report name, friendly terms, a link). qr_seed_admin_p5() puts the seeded
-- health wording, the qr_0014 column label and the smart-parameter cascade back after Reset demo data. The widget picker returns each report too.

create or replace function qr_app.qr_seed_admin_p5() returns void
language plpgsql set search_path = qr_app, pg_temp as $fn$
begin
  update qr_app.query_report set health = jsonb_build_object('status', 'Needs attention', 'checkedOn', '2026-12-09T02:00:00Z', 'issues', jsonb_build_array('Uses PII columns: First Name (DE_UserImport.FirstName). District users without the PII viewer role can''t use them.')) where id = 'qr_0007';
  update qr_app.query_report set health = jsonb_build_object('status', 'Broken', 'checkedOn', '2026-12-09T02:00:00Z', 'issues', jsonb_build_array('Vendor Code (DE_Vendor.VendorCode) no longer exists.')) where id = 'qr_0008';
  update qr_app.query_report set health = jsonb_build_object('status', 'Broken', 'checkedOn', '2026-12-09T02:00:00Z', 'issues', jsonb_build_array('Description (DE_Vendor.Description) is blocked in the Data Dictionary.')) where id = 'qr_0014';
  update qr_app.query_report set visual = replace(replace(visual::text, '"label": "Notes"', '"label": "Description"'), '"label":"Notes"', '"label":"Description"')::jsonb where id = 'qr_0014';
  update qr_app.smart_parameter set depends_on = 'Site type' where id = 'AllSites';
  update qr_app.smart_parameter set depends_on = 'District' where id in ('AllElementarySites', 'AllMiddleSites', 'AllHighSites');
end
$fn$;
select qr_app.qr_seed_admin_p5();

-- qr_admin_set_table_status: as in 20261218181703, plus the owner notification when a table is blocked (see the applied database for the full body).
-- qr_admin_widget_views: each row now carries its report ({ id, name, module, mode, scopeLevel, regionIds, visual, sqlText, parameters, ownerName, health }).
