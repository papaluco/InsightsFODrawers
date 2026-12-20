-- Query Reports prototype, Prompt 5 item 46: remove the dictionary seed's spreadsheet-artifact column "Match" (79 rows in qr_app.dd_column,
-- one per table). The seed JSON (docs/query-reports/data/data-dictionary-seed-system.json) no longer has it.
-- APPLIED with execute_sql after the PO's approval (79 rows removed); recorded in the history by hand. The TEMPORARY line in qr_app.run_scan
-- (20261219120000) was then removed, and the scan finds only the two seeded items (RetryCount new, VendorCode dropped).
create or replace function qr_app.qr_remove_seed_artifacts() returns integer
language plpgsql as $$
declare n integer;
begin
  delete from qr_app.dd_review_item where column_name = 'Match';
  delete from qr_app.dd_column where column_name = 'Match';
  get diagnostics n = row_count;
  return n;
end $$;


select qr_app.qr_remove_seed_artifacts() as match_rows_removed;
