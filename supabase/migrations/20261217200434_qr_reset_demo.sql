-- Query Reports prototype: Reset demo data (plan section 6, prototype bar).
--
-- APPLY BY HAND (Supabase SQL editor or `supabase db push`). This file holds the only destructive statements in the
-- prototype (TRUNCATE of the fake qr_demo tables), so the Supabase connector asks for interactive confirmation
-- before running it and the build session could not apply it.
--
-- qr_demo.qr_clear_demo_data() empties every qr_demo table; public.qr_reset_demo() clears, regenerates the fake data
-- (qr_demo.qr_generate_demo_data) and restores qr_app's seeded settings (qr_app.qr_seed_app_state).
-- Saved objects (reports, widgets, dashboards) get their own reset in Prompt 2.

create or replace function qr_demo.qr_clear_demo_data() returns void
language plpgsql
set search_path = qr_demo, pg_temp
as $fn$
begin
  truncate qr_demo."DE_UserImport", qr_demo."DE_ImportException", qr_demo."DE_ImportHeader",
           qr_demo."DE_Config", qr_demo."DE_ImportExportSchedule", qr_demo."DE_APIProviderRegion",
           qr_demo."DE_VendorRegion", qr_demo."DE_SISImport", qr_demo."DE_APIProvider", qr_demo."DE_Vendor",
           qr_demo."DE_APISource", qr_demo."DE_Import", qr_demo."DE_ConfigType", qr_demo."DE_ImportStatus",
           qr_demo."DE_ProcessingMethod", qr_demo."DE_FileFormat", qr_demo."DE_SchedulerFrequency",
           qr_demo."DE_IntervalType", qr_demo."PR_SCLicenseModules", qr_demo."PR_SCLicense",
           qr_demo."PR_SCLicenseStatus", qr_demo."PR_SCLicenseTypes", qr_demo."NF_UserRole", qr_demo."NF_Role",
           qr_demo."NF_User", qr_demo."NF_UserStatus", qr_demo."PR_Site", qr_demo."PR_SiteType",
           qr_demo."PR_SiteTypeType", qr_demo."PR_District", qr_demo."PR_Region", qr_demo."State";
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
  return v_result;
end
$fn$;

revoke execute on function qr_demo.qr_clear_demo_data() from public;
revoke execute on function public.qr_reset_demo() from public;
grant execute on function public.qr_reset_demo() to anon, authenticated;
