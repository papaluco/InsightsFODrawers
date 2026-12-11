-- Query Reports prototype: deterministic fake data for qr_demo (plan 3.4) plus the district reference rows in qr_app.
-- FAKE DATA ONLY: fictional district, vendor and person names, example.org emails, 555 phone numbers.
-- Real US ZIP codes (with approximate city-center coordinates) so the customer map looks right.
--
-- qr_demo.qr_generate_demo_data() fills the (empty) qr_demo tables; public.qr_reset_demo() clears and refills them. It uses setseed(), so every run
-- produces the same rows. Demo "now" is 2026-12-09 14:15 UTC (Wed 8:15 AM Central); no run is later than it.
-- Timestamps are stored as UTC (plan 9.2 default).

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------
create or replace function qr_demo.qr_pick(arr text[]) returns text
language sql volatile as $$ select arr[1 + floor(random() * array_length(arr, 1))::int] $$;

create or replace function qr_demo.qr_local_to_utc(ts timestamp, tz text) returns timestamp
language sql immutable as $$ select (ts at time zone tz) at time zone 'UTC' $$;

create or replace function qr_demo.qr_uuid(seed text) returns uuid
language sql immutable as $$ select md5(seed)::uuid $$;

-- ---------------------------------------------------------------------------------------------
-- Generator
-- ---------------------------------------------------------------------------------------------
create or replace function qr_demo.qr_generate_demo_data() returns jsonb
language plpgsql
set search_path = qr_demo, pg_temp
as $fn$
declare
  c_now          constant timestamp := '2026-12-09 14:15:00';   -- UTC; = Wed Dec 9, 2026 8:15 AM Central
  c_window_start constant timestamp := c_now - interval '90 days';
  c_thin_start   constant date := '2025-08-01';                  -- thin history: prior school year and summer
  c_outage_from  constant timestamp := '2026-11-18 00:00:00';    -- injected vendor outage (Bridgeway Campus API)
  c_outage_to    constant timestamp := '2026-11-22 00:00:00';

  first_names text[] := array['Avery','Jordan','Riley','Morgan','Casey','Quinn','Rowan','Emerson','Harper','Sawyer',
    'Reese','Finley','Parker','Dakota','Skyler','Hayden','Peyton','Kendall','Logan','Blake','Cameron','Drew','Elliot',
    'Jamie','Kai','Lane','Marlow','Noel','Oakley','Sage','Tatum','Wren','Ellis','Arden','Briar','Linden'];
  last_names text[] := array['Ashdown','Brightwater','Calloway','Dunleavy','Everhart','Fairbrook','Galloway','Holloway',
    'Ingleby','Jessop','Kettering','Lockridge','Merriweather','Northcott','Oakes','Pemberton','Quillon','Ravenscroft',
    'Stanhope','Thackery','Underhill','Vantreese','Whitlock','Yardley','Bramblett','Cobbleston','Dewhurst','Fenwright'];
  -- Obviously fake people for the PII staging table (DE_UserImport).
  fake_last_names text[] := array['Sampleton','Testwell','Placeholder','Demoworth','Fakesley','Mockford','Pretendo',
    'Dummington','Exampleby','Fictionaire'];

  r record; c record; d record;
  v_day date; v_k int; v_local timestamp; v_utc timestamp; v_status int; v_r double precision;
  v_dur int; v_exc int; v_err text; v_disp text; v_n int; v_id int; v_count_runs int; v_count_exc int;
  v_site_names text[]; v_i int; v_user int;
begin
  perform setseed(0.4242);

  -- Insert-only: the tables must be empty. Reset demo data (public.qr_reset_demo, migration 20261211000005) clears
  -- them first; that migration holds the destructive statements and is applied by hand.
  if exists (select 1 from qr_demo."PR_Region") then
    raise exception 'qr_demo already has data. Use public.qr_reset_demo() to regenerate it.';
  end if;

  -- -------------------------------------------------------------------------------------------
  -- Global lookups
  -- -------------------------------------------------------------------------------------------
  insert into qr_demo."State" ("StateId","StateCd","Description") values
    (1,'AL','Alabama'),(2,'AK','Alaska'),(3,'AZ','Arizona'),(4,'AR','Arkansas'),(5,'CA','California'),
    (6,'CO','Colorado'),(7,'CT','Connecticut'),(8,'DE','Delaware'),(9,'DC','District of Columbia'),(10,'FL','Florida'),
    (11,'GA','Georgia'),(12,'HI','Hawaii'),(13,'ID','Idaho'),(14,'IL','Illinois'),(15,'IN','Indiana'),(16,'IA','Iowa'),
    (17,'KS','Kansas'),(18,'KY','Kentucky'),(19,'LA','Louisiana'),(20,'ME','Maine'),(21,'MD','Maryland'),
    (22,'MA','Massachusetts'),(23,'MI','Michigan'),(24,'MN','Minnesota'),(25,'MS','Mississippi'),(26,'MO','Missouri'),
    (27,'MT','Montana'),(28,'NE','Nebraska'),(29,'NV','Nevada'),(30,'NH','New Hampshire'),(31,'NJ','New Jersey'),
    (32,'NM','New Mexico'),(33,'NY','New York'),(34,'NC','North Carolina'),(35,'ND','North Dakota'),(36,'OH','Ohio'),
    (37,'OK','Oklahoma'),(38,'OR','Oregon'),(39,'PA','Pennsylvania'),(40,'RI','Rhode Island'),(41,'SC','South Carolina'),
    (42,'SD','South Dakota'),(43,'TN','Tennessee'),(44,'TX','Texas'),(45,'UT','Utah'),(46,'VT','Vermont'),
    (47,'VA','Virginia'),(48,'WA','Washington'),(49,'WV','West Virginia'),(50,'WI','Wisconsin'),(51,'WY','Wyoming');

  insert into qr_demo."PR_SiteTypeType" ("SiteTypeTypeCode","SiteTypeTypeDescription") values
    ('ELEM','Elementary'),('MID','Middle'),('HIGH','High'),('CK','Central Kitchen');
  insert into qr_demo."NF_UserStatus" ("UserStatusId","Description") values (1,'Active'),(2,'Inactive'),(3,'Locked');
  insert into qr_demo."PR_SCLicenseStatus" ("SC_LicenseStatusId","LicenseStatusName") values
    (1,'Active'),(2,'Expired'),(3,'Pending renewal'),(4,'Cancelled');
  insert into qr_demo."PR_SCLicenseTypes" ("LicenseTypeId","LicenseTypeName","Description") values
    (1,'Per site','Licensed by number of Sites'),(2,'Per student','Licensed by enrolled students'),
    (3,'Enterprise','District-wide license');

  insert into qr_demo."DE_ConfigType" ("ConfigTypeID","ConfigType","ConfigTypeDescription","Status","CreatedOn") values
    (1,'IMP','Import',1,'2020-06-01'),(2,'EXP','Export',1,'2020-06-01');
  insert into qr_demo."DE_Import" ("ImportID","ImportName","ImportDescription","Version","Status","IsVisibleOnApp","CreatedOn","IsExport","IsPIIEnabled","IsVisibleOnMonitor") values
    (1,'Student Import','Student demographic and enrollment data from the SIS','3.2',1,true,'2020-06-01',false,true,true),
    (2,'Adult Import','Staff and adult user accounts','2.4',1,true,'2020-06-01',false,true,true),
    (3,'Direct Certification Import','State direct certification matches','2.0',1,true,'2020-06-01',false,true,true),
    (4,'SNAP Import','SNAP benefit matches','1.6',1,true,'2021-01-15',false,true,true),
    (5,'Site Import','Site list updates','1.1',1,true,'2021-01-15',false,false,true),
    (6,'Payments Export','Online payment transactions sent to the district finance system','1.3',1,true,'2022-03-01',true,false,true);
  insert into qr_demo."DE_ImportStatus" ("ImportStatusID","ImportStatus","IsActive") values
    (1,'Success',true),(2,'Completed with exceptions',true),(3,'Error',true),(4,'Cancelled',true),(5,'In progress',true);
  insert into qr_demo."DE_ProcessingMethod" ("Id","ProcessingMethod","CreatedOn") values (1,'File','2020-06-01'),(2,'API','2020-06-01');
  insert into qr_demo."DE_FileFormat" ("FileFormatId","FileFormatName","Status") values
    (1,'CSV',true),(2,'Tab-delimited',true),(3,'Pipe-delimited',true),(4,'Fixed width',true),(5,'JSON',true);
  insert into qr_demo."DE_APISource" ("APISourceId","APISourceName") values (1,'SIS API'),(2,'State DC API'),(3,'Payment gateway API');
  insert into qr_demo."DE_SchedulerFrequency" ("Id","Value","Status","Description","CreatedOn") values
    (1,0,1,'Once','2020-06-01'),(2,1,1,'Hourly','2020-06-01'),(3,24,1,'Daily','2020-06-01'),(4,168,1,'Weekly','2020-06-01');
  insert into qr_demo."DE_IntervalType" ("IntervalTypeID","IntervalType","Description","Status","CreatedOn") values
    (1,'MIN','Minutes',1,'2020-06-01'),(2,'HR','Hours',1,'2020-06-01'),(3,'DAY','Days',1,'2020-06-01');

  -- Fictional vendors and API providers (no real company names).
  insert into qr_demo."DE_Vendor" ("VendorId","Name","Description","Status","CreatedOn") values
    (1,'Northstar SIS','Student information system',1,'2020-06-01'),
    (2,'Bridgeway Campus','Student information system',1,'2020-06-01'),
    (3,'Lumen Student','Student information system',1,'2020-06-01'),
    (4,'ClassHarbor','Student information system',1,'2020-06-01'),
    (5,'Meridian Rostering','Rostering service',1,'2020-06-01'),
    (6,'StateLink DC','State direct certification and SNAP feed',1,'2020-06-01'),
    (7,'HR Ledger','Human resources system (adult accounts)',1,'2020-06-01'),
    (8,'PayLane','Online payments',1,'2021-01-15'),
    (9,'Coinwell Payments','Online payments',1,'2021-01-15'),
    (10,'Keystone Records','Student information system',1,'2021-01-15'),
    (11,'Tallgrass Learning','Learning management system',1,'2022-03-01'),
    (12,'Summit Roster','Rostering service',1,'2022-03-01');
  insert into qr_demo."DE_APIProvider" ("APIProviderId","Name","Status","CreatedOn") values
    (1,'Northstar SIS',1,'2020-06-01'),(2,'Bridgeway Campus',1,'2020-06-01'),(3,'Lumen Student',1,'2020-06-01'),
    (4,'ClassHarbor',1,'2020-06-01'),(5,'Meridian Rostering',1,'2020-06-01'),(6,'StateLink DC',1,'2020-06-01'),
    (7,'PayLane',1,'2021-01-15');
  insert into qr_demo."DE_SISImport" ("SISImportId","ImportId","APIProviderId","Status","DisplayOrder") values
    (1,1,1,1,1),(2,1,2,1,2),(3,1,3,1,3),(4,1,4,1,4),(5,1,5,1,5);

  -- -------------------------------------------------------------------------------------------
  -- Districts: 3 full districts, ~40 Global-only background districts, 1 CyberSoft internal region
  -- -------------------------------------------------------------------------------------------
  create temp table qz (ord int, zip text, city text, st text, lat numeric, lng numeric, tz text) on commit drop;
  insert into qz values
    (1,'76504','Temple','TX',31.1001,-97.3427,'America/Chicago'),
    (2,'02360','Plymouth','MA',41.9584,-70.6673,'America/New_York'),
    (3,'81501','Grand Junction','CO',39.0639,-108.5506,'America/Denver'),
    (4,'30303','Atlanta','GA',33.7525,-84.3915,'America/New_York'),
    (5,'60601','Chicago','IL',41.8858,-87.6181,'America/Chicago'),
    (6,'78701','Austin','TX',30.2711,-97.7437,'America/Chicago'),
    (7,'85004','Phoenix','AZ',33.4515,-112.0685,'America/Phoenix'),
    (8,'98101','Seattle','WA',47.6114,-122.3305,'America/Los_Angeles'),
    (9,'97201','Portland','OR',45.5079,-122.6901,'America/Los_Angeles'),
    (10,'95814','Sacramento','CA',38.5804,-121.4922,'America/Los_Angeles'),
    (11,'92101','San Diego','CA',32.7194,-117.1628,'America/Los_Angeles'),
    (12,'89101','Las Vegas','NV',36.1720,-115.1224,'America/Los_Angeles'),
    (13,'84101','Salt Lake City','UT',40.7559,-111.8968,'America/Denver'),
    (14,'83702','Boise','ID',43.6326,-116.2045,'America/Boise'),
    (15,'59601','Helena','MT',46.5934,-112.0365,'America/Denver'),
    (16,'82001','Cheyenne','WY',41.1428,-104.7964,'America/Denver'),
    (17,'87102','Albuquerque','NM',35.0812,-106.6467,'America/Denver'),
    (18,'68102','Omaha','NE',41.2587,-95.9349,'America/Chicago'),
    (19,'66603','Topeka','KS',39.0558,-95.6750,'America/Chicago'),
    (20,'73102','Oklahoma City','OK',35.4701,-97.5199,'America/Chicago'),
    (21,'72201','Little Rock','AR',34.7480,-92.2760,'America/Chicago'),
    (22,'70112','New Orleans','LA',29.9566,-90.0778,'America/Chicago'),
    (23,'39201','Jackson','MS',32.2930,-90.1867,'America/Chicago'),
    (24,'35203','Birmingham','AL',33.5208,-86.8105,'America/Chicago'),
    (25,'37203','Nashville','TN',36.1502,-86.7896,'America/Chicago'),
    (26,'40202','Louisville','KY',38.2526,-85.7519,'America/New_York'),
    (27,'46204','Indianapolis','IN',39.7714,-86.1577,'America/Indiana/Indianapolis'),
    (28,'43215','Columbus','OH',39.9670,-83.0050,'America/New_York'),
    (29,'48226','Detroit','MI',42.3317,-83.0500,'America/Detroit'),
    (30,'53202','Milwaukee','WI',43.0450,-87.9006,'America/Chicago'),
    (31,'55401','Minneapolis','MN',44.9850,-93.2700,'America/Chicago'),
    (32,'50309','Des Moines','IA',41.5868,-93.6250,'America/Chicago'),
    (33,'63101','St. Louis','MO',38.6312,-90.1924,'America/Chicago'),
    (34,'57501','Pierre','SD',44.3683,-100.3510,'America/Chicago'),
    (35,'58501','Bismarck','ND',46.8083,-100.7837,'America/Chicago'),
    (36,'28202','Charlotte','NC',35.2271,-80.8431,'America/New_York'),
    (37,'29201','Columbia','SC',34.0007,-81.0348,'America/New_York'),
    (38,'32801','Orlando','FL',28.5421,-81.3790,'America/New_York'),
    (39,'23219','Richmond','VA',37.5407,-77.4360,'America/New_York'),
    (40,'21202','Baltimore','MD',39.2963,-76.6101,'America/New_York'),
    (41,'19103','Philadelphia','PA',39.9525,-75.1740,'America/New_York'),
    (42,'12207','Albany','NY',42.6526,-73.7562,'America/New_York'),
    (43,'04101','Portland','ME',43.6591,-70.2568,'America/New_York');

  create temp table qd (
    region_id int, name text, code text, zip text, city text, st text, tz text, students int, sis int, kind text,
    sy_prev_start date, sy_prev_end date, sy_cur_start date, sy_cur_end date
  ) on commit drop;

  insert into qd values
    (101,'Cedar Valley Unified','CVU','76504','Temple','TX','America/Chicago',21400,1,'main','2025-08-13','2026-05-28','2026-08-12','2027-05-27'),
    (102,'Harbor Point Public Schools','HPPS','02360','Plymouth','MA','America/New_York',9800,2,'main','2025-09-03','2026-06-17','2026-09-08','2027-06-18'),
    (103,'Mesa Ridge School District','MRSD','81501','Grand Junction','CO','America/Denver',5600,3,'main','2025-08-06','2026-05-22','2026-08-05','2027-05-21');

  -- Background districts (Global only): fictional names, real ZIP codes.
  insert into qd
  select 200 + z.ord - 3,
         b.nm || ' ' || (array['Unified','School District','Public Schools','Consolidated Schools'])[1 + (z.ord % 4)],
         upper(left(b.nm, 3)) || (z.ord - 3)::text,
         z.zip, z.city, z.st, z.tz,
         (1200 + floor(random() * 58000))::int,
         case when z.r < 0.35 then 1 when z.r < 0.60 then 2 when z.r < 0.78 then 3 when z.r < 0.90 then 4 else 5 end,
         'background',
         '2025-08-14','2026-05-29','2026-08-13','2027-05-28'
  from (select qz.*, random() as r from qz) z
  join (select row_number() over () + 3 as ord, nm from unnest(array[
      'Amberlyn','Brindlecrest','Copperleaf','Driftmoor','Elmsworth','Foxhollow','Glenmerrow','Hartwillow',
      'Ironbriar','Junipera','Kestrelton','Larkspur Vale','Marrowfield','Northwyn','Oakhaven Ridge','Pinecrest Hollow',
      'Quarrystone','Redfernley','Silverbell','Thistledown','Umberlee','Valemont','Willowmere','Yarrowfield',
      'Ashgrove Bend','Bramblewick','Clearbrook Run','Dunmorrow','Emberly','Fallowmere','Goldenreach','Hollowmere',
      'Ivywood Bend','Jasperfield','Kinderlake','Lindenmoor','Mossbank','Nettlecomb','Orchardine','Prairiemoor'
    ]) as nm) b on b.ord = z.ord
  where z.ord > 3;

  insert into qr_demo."PR_Region" ("RegionId","IsISD","Name","Description","IsActive","DistrictRegionId","IsConfirmedLicense","LicenseConfirmedOn","SkipOnboarding","IsComplete","IsDemo","AddedOn")
  values (1,false,'CyberSoft (internal)','Internal region for CyberSoft staff accounts',true,null,true,'2020-06-01',true,true,false,'2020-06-01');
  insert into qr_demo."PR_Region" ("RegionId","IsISD","Name","Description","IsActive","DistrictRegionId","IsConfirmedLicense","LicenseConfirmedOn","SkipOnboarding","IsComplete","IsDemo","AddedOn")
  select region_id, false, name, name || ' (fictional district)', true, region_id, true, '2026-06-15', true, true, false,
         '2019-07-01'::timestamp + (region_id % 40) * interval '23 days'
  from qd;

  insert into qr_demo."PR_District" ("DistrictId","RegionId","DistrictName","DistrictCode","DistrictAddressLine1","DistrictCity","DistrictZip","StateId","DistrictPhone","NSLPStudentsCount","FreeStudentCount","ReducedStudentCount","IsParentOnlineEnabled","ShowOnboarding")
  select qd.region_id, qd.region_id, qd.name, qd.code, (100 + qd.region_id) || ' Example Way', qd.city, qd.zip, s."StateId",
         '(555) 010-' || lpad((qd.region_id)::text, 4, '0'), qd.students,
         (qd.students * (0.35 + random() * 0.25))::int, (qd.students * (0.05 + random() * 0.05))::int, true, false
  from qd join qr_demo."State" s on s."StateCd" = qd.st;

  -- -------------------------------------------------------------------------------------------
  -- Sites and site types (3 full districts only)
  -- -------------------------------------------------------------------------------------------
  for d in select * from qd where kind = 'main' order by region_id loop
    insert into qr_demo."PR_SiteType" ("SiteTypeId","IsSupplier","Description","IsProductionEnabled","RegionId","SiteTypeTypeCode","MaximumAlaCarteCount")
    values (d.region_id * 100 + 1, false, 'Elementary', true, d.region_id, 'ELEM', 3),
           (d.region_id * 100 + 2, false, 'Middle', true, d.region_id, 'MID', 5),
           (d.region_id * 100 + 3, false, 'High', true, d.region_id, 'HIGH', 8),
           (d.region_id * 100 + 4, true, 'Central Kitchen', true, d.region_id, 'CK', 0);
  end loop;

  create temp table qs (region_id int, n int, type_k int, name text) on commit drop;
  insert into qs
  select 101, row_number() over (), t.k, t.nm from (values
    (1,'Alder Elementary'),(1,'Birchwood Elementary'),(1,'Cedar Hollow Elementary'),(1,'Dogwood Elementary'),
    (1,'Evergreen Elementary'),(1,'Fernhill Elementary'),(1,'Goldenrod Elementary'),(1,'Hawthorne Elementary'),
    (1,'Ironleaf Elementary'),(1,'Juniper Elementary'),(1,'Kingsley Park Elementary'),(1,'Laurel Elementary'),
    (1,'Maple Glen Elementary'),(1,'Northgate Elementary'),(1,'Oak Ridge Elementary'),(1,'Prairie View Elementary'),
    (1,'Quail Run Elementary'),(1,'Riverside Elementary'),
    (2,'Sycamore Middle'),(2,'Timberline Middle'),(2,'Upland Middle'),(2,'Valley View Middle'),(2,'Willow Creek Middle'),
    (3,'Cedar Valley High'),(3,'Bluebonnet High'),(3,'Lakeshore High'),(3,'Red Mesa High'),
    (4,'Cedar Valley Central Kitchen')) as t(k, nm);
  insert into qs
  select 102, row_number() over (), t.k, t.nm from (values
    (1,'Anchor Bay Elementary'),(1,'Beacon Hill Elementary'),(1,'Cranberry Elementary'),(1,'Dune Grass Elementary'),
    (1,'Eelgrass Cove Elementary'),(1,'Foghorn Elementary'),(1,'Gull Point Elementary'),(1,'Heron Marsh Elementary'),
    (2,'Lighthouse Middle'),(2,'Mariner Middle'),(2,'Saltmeadow Middle'),
    (3,'Harbor Point High'),(3,'Seawall High'),
    (4,'Harbor Point Central Kitchen')) as t(k, nm);
  insert into qs
  select 103, row_number() over (), t.k, t.nm from (values
    (1,'Arroyo Elementary'),(1,'Bitterbrush Elementary'),(1,'Canyon Wren Elementary'),(1,'Desert Sage Elementary'),
    (1,'Elk Park Elementary'),
    (2,'Juniper Flats Middle'),(2,'Monument Middle'),
    (3,'Mesa Ridge High'),
    (4,'Mesa Ridge Central Kitchen')) as t(k, nm);

  insert into qr_demo."PR_Site" ("SiteId","SiteName","SiteDescription","IsActive","SiteCode","NumLines","RegionId","SiteTypeId","DistrictRegionId","City","ZipCode","StateId","PhoneNumber","AddressLine1","IsFeedingSite","IncludeForReimbursement","FoodPreparationSiteId","PrimeroSchoolId","GroupGuid","AddedOn")
  select ((qs.region_id - 100) * 1000 + qs.n)::smallint, qs.name, qs.name, not (qs.n = 7),          -- one inactive Site per district
         lpad(((qs.region_id - 100) * 100 + qs.n)::text, 4, '0'),
         case qs.type_k when 1 then 2 when 2 then 3 when 3 then 5 else 0 end,
         qs.region_id, qs.region_id * 100 + qs.type_k, qs.region_id, qd.city, qd.zip, s."StateId",
         '(555) 01' || (qs.region_id - 100) || '-' || lpad(qs.n::text, 4, '0'), (200 + qs.n * 10) || ' Example Rd',
         qs.type_k <> 4, qs.type_k <> 4, null,
         qr_demo.qr_uuid('site' || qs.region_id || '-' || qs.n), qr_demo.qr_uuid('group' || qs.region_id), '2019-07-01'
  from qs join qd on qd.region_id = qs.region_id join qr_demo."State" s on s."StateCd" = qd.st;
  -- Elementary Sites are fed by their district's central kitchen.
  update qr_demo."PR_Site" p set "FoodPreparationSiteId" = ck."SiteId"
  from qr_demo."PR_Site" ck
  where ck."RegionId" = p."RegionId" and ck."SiteTypeId" % 100 = 4 and p."SiteTypeId" % 100 = 1;

  -- -------------------------------------------------------------------------------------------
  -- Roles and users. Persona users are fixed (src/features/queryReports/access/personas.ts mirrors them).
  -- -------------------------------------------------------------------------------------------
  insert into qr_demo."NF_Role" ("RoleId","RoleDescription","RoleType","RegionId","IsReadOnly")
  values (101, 'Customer Support', 'C', 1, false), (102, 'Platform Team', 'C', 1, false);
  for d in select * from qd where kind = 'main' order by region_id loop
    insert into qr_demo."NF_Role" ("RoleId","RoleDescription","RoleType","RegionId","IsReadOnly")
    select d.region_id * 100 + k, nm, 'D', d.region_id, k = 1
    from (values (1,'Reports Viewer'),(2,'Director'),(3,'District IT'),(4,'Cafeteria Manager'),(5,'Accountant'),(6,'Menu Planner')) as t(k, nm);
  end loop;

  -- CyberSoft staff (region 1)
  insert into qr_demo."NF_User" ("UserId","UserName","FirstName","LastName","Email","UserStatusId","RegionId","DefaultRegionId","PrimeroUserId","LastLoginDate","CreationDate","Password","AuthenticationMode")
  values
    (1001,'dkettering','Dana','Kettering','dana.kettering@example.org',1,1,1,qr_demo.qr_uuid('u1001'),'2026-12-09 13:40','2021-03-01','not-a-real-hash','Forms'),
    (1002,'alockridge','Alex','Lockridge','alex.lockridge@example.org',1,1,1,qr_demo.qr_uuid('u1002'),'2026-12-09 12:05','2020-06-01','not-a-real-hash','Forms'),
    (1003,'snorthcott','Sam','Northcott','sam.northcott@example.org',1,1,1,qr_demo.qr_uuid('u1003'),'2026-12-08 21:10','2022-01-10','not-a-real-hash','Forms'),
    (1004,'jwhitlock','Jamie','Whitlock','jamie.whitlock@example.org',1,1,1,qr_demo.qr_uuid('u1004'),'2026-12-09 09:30','2023-05-15','not-a-real-hash','Forms'),
    (1005,'ppemberton','Peyton','Pemberton','peyton.pemberton@example.org',1,1,1,qr_demo.qr_uuid('u1005'),'2026-12-07 16:45','2024-08-19','not-a-real-hash','Forms');
  insert into qr_demo."NF_UserRole" ("UserRoleId","UserId","RoleId","DistrictRegionId")
  values (1001,1001,101,1),(1002,1002,102,1),(1003,1003,102,1),(1004,1004,101,1),(1005,1005,101,1);

  for d in select * from qd where kind = 'main' order by region_id loop
    for v_i in 1..40 loop
      v_user := d.region_id * 1000 + v_i;
      insert into qr_demo."NF_User" ("UserId","UserName","FirstName","LastName","Email","WorkPhone","UserStatusId","RegionId","DefaultRegionId","PrimeroUserId","LastLoginDate","CreationDate","Password","AuthenticationMode","CreatedUserId")
      select v_user, lower(left(f, 1) || l) || v_i, f, l, lower(f || '.' || l) || '@example.org',
             '(555) 02' || (d.region_id - 100) || '-' || lpad(v_i::text, 4, '0'),
             case when v_i > 36 then 2 else 1 end, d.region_id, d.region_id, qr_demo.qr_uuid('u' || v_user),
             c_now - (random() * 20 || ' days')::interval, '2019-08-01'::timestamp + (v_i * 13 || ' days')::interval,
             'not-a-real-hash', 'Forms', null
      from (select
              case when v_i <= 3 then (case d.region_id
                     when 101 then array['Riley','Jordan','Morgan']
                     when 102 then array['Casey','Quinn','Rowan']
                     else array['Harper','Sawyer','Emerson'] end)[v_i]
                   else qr_demo.qr_pick(first_names) end as f,
              case when v_i <= 3 then (case d.region_id
                     when 101 then array['Ashdown','Brightwater','Calloway']
                     when 102 then array['Dunleavy','Everhart','Fairbrook']
                     else array['Galloway','Holloway','Ingleby'] end)[v_i]
                   else qr_demo.qr_pick(last_names) end as l) nm;
      insert into qr_demo."NF_UserRole" ("UserRoleId","UserId","RoleId","DistrictRegionId")
      values (v_user, v_user,
              d.region_id * 100 + case v_i when 1 then 1 when 2 then 2 when 3 then 3 else 4 + (v_i % 3) end,
              d.region_id);
    end loop;
  end loop;

  -- -------------------------------------------------------------------------------------------
  -- Licenses (every district, including background)
  -- -------------------------------------------------------------------------------------------
  insert into qr_demo."PR_SCLicense" ("SC_LicenseID","LicenseKey","RegionId","PurchaseDate","StartDate","EndDate","IsRenewal","Description","LicenseStatusId","ParentLicenseID","GeneratedBy","GeneratedDate","ActivityStatus","AutoRenew","Sites")
  select qd.region_id * 10, 'SC-' || qd.region_id || '-2025', qd.region_id, '2025-05-20', '2025-07-01', '2026-06-30', false,
         'SchoolCafé license 2025–26', 2, null, 'Licensing team', '2025-05-20', 'Closed', true,
         greatest(3, qd.students / 600)
  from qd;
  insert into qr_demo."PR_SCLicense" ("SC_LicenseID","LicenseKey","RegionId","PurchaseDate","StartDate","EndDate","IsRenewal","Description","LicenseStatusId","ParentLicenseID","GeneratedBy","GeneratedDate","ActivityStatus","AutoRenew","Sites")
  select qd.region_id * 10 + 1, 'SC-' || qd.region_id || '-2026', qd.region_id, '2026-05-18', '2026-07-01',
         case when qd.region_id % 9 = 0 then '2026-12-31'::date else '2027-06-30'::date end, true,
         'SchoolCafé license 2026–27',
         case when qd.region_id % 9 = 0 then 3 when qd.region_id % 17 = 0 then 4 else 1 end,
         qd.region_id * 10, 'Licensing team', '2026-05-18', 'Open', qd.region_id % 5 <> 0,
         greatest(3, qd.students / 600)
  from qd;
  insert into qr_demo."PR_SCLicenseModules" ("SC_LicenseModuleID","LicenseID","ModuleID","LicenseName","LicenseTypeId","LicenseCount","Revenue","CreatedAt","UpdatedAt","IsActive")
  select l."SC_LicenseID" * 100 + m.k, l."SC_LicenseID", m.k, m.nm, m.lt,
         case m.lt when 2 then qd.students else greatest(3, qd.students / 600) end,
         round((case m.lt when 2 then qd.students * 0.9 else greatest(3, qd.students / 600) * 1400 end)::numeric, 2),
         l."PurchaseDate", l."PurchaseDate", l."LicenseStatusId" in (1, 3)
  from qr_demo."PR_SCLicense" l
  join qd on qd.region_id = l."RegionId"
  cross join (values (1,'Accountability',1),(2,'Eligibility',2),(3,'Account Management',2),(4,'Inventory',1),
                     (5,'Menu Planning',1),(6,'Production',1),(7,'Financials',3),(8,'Insights',3),(9,'Data Exchange',3)) as m(k, nm, lt)
  where m.k <= 5 or (m.k + qd.region_id) % 3 <> 0;                      -- not every district licenses every module

  -- -------------------------------------------------------------------------------------------
  -- Data Exchange configurations, schedules, vendor and provider links
  -- -------------------------------------------------------------------------------------------
  create temp table qc (
    config_id int, region_id int, name text, import_id int, vendor_id int, method int, provider_id int,
    api_source_id int, file_format_id int, runs_per_day int, first_time time, step interval,
    weekdays_only boolean, every_n_days int, config_type int, freq_id int
  ) on commit drop;

  insert into qc values
    -- Cedar Valley (Northstar SIS) — about 1,800 runs in the 90-day window
    (10101,101,'Northstar SIS – student sync (API)',1,1,2,1,1,5,8,'05:00','2 hours',false,1,1,2),
    (10102,101,'Northstar SIS – student nightly file',1,1,1,null,null,1,1,'02:30','0',false,1,1,3),
    (10103,101,'HR Ledger – adult accounts',2,7,1,null,null,1,1,'03:00','0',true,1,1,3),
    (10104,101,'StateLink – direct certification (API)',3,6,2,6,2,5,2,'06:00','6 hours',true,1,1,2),
    (10105,101,'StateLink – SNAP matches',4,6,1,null,null,3,1,'04:00','0',true,1,1,3),
    (10106,101,'Northstar SIS – Site list',5,1,1,null,null,1,1,'01:00','0',false,7,1,4),
    (10107,101,'PayLane – payments export',6,8,1,null,null,2,1,'23:00','0',false,1,2,3),
    (10108,101,'Meridian Rostering – student roster (API)',1,5,2,5,1,5,4,'06:30','3 hours',false,1,1,2),
    -- Harbor Point (Bridgeway Campus, hit by the November outage) — about 1,100 runs
    (10201,102,'Bridgeway Campus – student sync (API)',1,2,2,2,1,5,6,'06:00','2 hours',false,1,1,2),
    (10202,102,'Bridgeway Campus – student nightly file',1,2,1,null,null,1,1,'02:00','0',false,1,1,3),
    (10203,102,'HR Ledger – adult accounts',2,7,1,null,null,1,1,'03:30','0',true,1,1,3),
    (10204,102,'StateLink – direct certification (API)',3,6,2,6,2,5,2,'07:00','5 hours',true,1,1,2),
    (10205,102,'StateLink – SNAP matches',4,6,1,null,null,3,1,'04:30','0',true,1,1,3),
    (10207,102,'Coinwell – payments export',6,9,1,null,null,2,1,'22:30','0',false,1,2,3),
    -- Mesa Ridge (Lumen Student) — about 700 runs
    (10301,103,'Lumen Student – student sync (API)',1,3,2,3,1,5,4,'05:30','3 hours',false,1,1,2),
    (10302,103,'Lumen Student – student nightly file',1,3,1,null,null,1,1,'02:15','0',false,1,1,3),
    (10303,103,'HR Ledger – adult accounts',2,7,1,null,null,4,1,'03:15','0',true,1,1,3),
    (10304,103,'StateLink – direct certification file',3,6,1,null,null,3,1,'05:00','0',true,1,1,3),
    (10307,103,'PayLane – payments export',6,8,1,null,null,2,1,'23:30','0',false,1,2,3);

  -- Background districts: student SIS API daily, adult file every 2 days, DC file weekly.
  insert into qc
  select qd.region_id * 100 + 1, qd.region_id, p."Name" || ' – student sync (API)', 1, qd.sis, 2, qd.sis, 1, 5, 1, '05:30', '0', false, 1, 1, 3
  from qd join qr_demo."DE_APIProvider" p on p."APIProviderId" = qd.sis where qd.kind = 'background';
  insert into qc
  select qd.region_id * 100 + 3, qd.region_id, 'HR Ledger – adult accounts', 2, 7, 1, null, null, 1, 1, '03:00', '0', false, 2, 1, 3
  from qd where qd.kind = 'background';
  insert into qc
  select qd.region_id * 100 + 4, qd.region_id, 'StateLink – direct certification file', 3, 6, 1, null, null, 3, 1, '05:00', '0', false, 7, 1, 4
  from qd where qd.kind = 'background';

  insert into qr_demo."DE_APIProviderRegion" ("APIProviderRegionId","APIProviderId","RegionId","Status","CreatedOn","ImportId")
  select qc.config_id, qc.provider_id, qc.region_id, 1, '2024-07-01', qc.import_id from qc where qc.method = 2;

  insert into qr_demo."DE_VendorRegion" ("Id","VendorId","RegionId","IsActive","CreatedOn")
  select row_number() over (order by region_id, vendor_id), vendor_id, region_id, true, '2024-07-01'
  from (select distinct region_id, vendor_id from qc) v;

  insert into qr_demo."DE_ImportExportSchedule" ("ScheduleId","ImportId","RegionId","Status","CreatedOn","IsScheduled","WeekDays","StartTime","EndTime","SchedulerFrequencyId","IntervalTypeId","TimesOfDay")
  select qc.config_id, qc.import_id, qc.region_id, 1, '2024-07-01', true,
         case when qc.weekdays_only then 62 else 127 end,                 -- bitmask Sun=1 … Sat=64
         qc.first_time,
         case when qc.runs_per_day > 1 then qc.first_time + qc.step * (qc.runs_per_day - 1) else null end,
         qc.freq_id, case when qc.runs_per_day > 1 then 2 else 3 end, qc.runs_per_day
  from qc;

  insert into qr_demo."DE_Config" ("ConfigID","ConfigTypeID","ConfigName","ConfigDescription","ImportID","RegionID","VendorName","DelimiterID","QualifierID","IncludeHeader","Version","Status","CreatedOn","APIProviderRegionId","IsStateDefault","Parameter","ScheduleId","FileFormatId","APISourceId","IsDeleted")
  select qc.config_id, qc.config_type, qc.name,
         case qc.method when 2 then 'API connection, ' else 'File drop, ' end || i."ImportName",
         qc.import_id, qc.region_id, left(v."Name", 30), case qc.file_format_id when 2 then 2 when 3 then 3 else 1 end, 1,
         qc.method = 1, '1.0', 1, '2024-07-01',
         case when qc.method = 2 then qc.config_id end, false, null, qc.config_id, qc.file_format_id,
         qc.api_source_id, false
  from qc join qr_demo."DE_Import" i on i."ImportID" = qc.import_id join qr_demo."DE_Vendor" v on v."VendorId" = qc.vendor_id;

  -- -------------------------------------------------------------------------------------------
  -- Import runs (DE_ImportHeader)
  -- -------------------------------------------------------------------------------------------
  create temp table qr_runs (
    region_id int, config_id int, import_id int, method int, provider_id int, created_on timestamp,
    status int, duration_s int, exceptions int, error_message text, display_error text, files int, created_by int
  ) on commit drop;

  for c in select qc.*, qd.tz, qd.kind from qc join qd on qd.region_id = qc.region_id order by qc.config_id loop
    -- Full cadence for the last 90 days; thin cadence (every 4th day, one run) before that, full districts only.
    for v_day in select generate_series(
                   case when c.kind = 'main' then c_thin_start else (c_window_start - interval '1 day')::date end,
                   c_now::date, interval '1 day')::date loop
      if c.weekdays_only and extract(isodow from v_day) > 5 then continue; end if;
      for v_k in 0 .. c.runs_per_day - 1 loop
        v_local := v_day + c.first_time + c.step * v_k + (floor(random() * 6) || ' minutes')::interval;
        v_utc := qr_demo.qr_local_to_utc(v_local, c.tz);
        if v_utc > c_now then continue; end if;
        if v_utc < c_window_start then
          -- thin history: one run every 4th day per configuration
          if v_k > 0 or (v_day - c_thin_start) % 4 <> 0 then continue; end if;
        elsif c.every_n_days > 1 and (v_day - c_thin_start) % c.every_n_days <> 0 then
          continue;
        end if;

        v_r := random();
        v_err := null; v_disp := null; v_exc := 0;
        if c.method = 2 and c.provider_id = 2 and v_utc >= c_outage_from and v_utc < c_outage_to and random() < 0.85 then
          v_status := 3;
          v_err := 'API request to Bridgeway Campus timed out after 120 seconds (HTTP 504).';
          v_disp := 'The SIS provider did not respond. The import will retry at the next scheduled time.';
        elsif v_r < 0.88 then v_status := 1;
        elsif v_r < 0.94 then v_status := 2; v_exc := 1 + floor(power(random(), 2) * 40)::int;
        elsif v_r < 0.99 then
          v_status := 3;
          if c.method = 2 then
            v_err := qr_demo.qr_pick(array['Authentication failed: access token expired.',
                                           'Rate limit exceeded (HTTP 429). Retry after 300 seconds.',
                                           'Provider returned malformed JSON at record 1,204.']);
            v_disp := 'The connection to the provider failed. Check the API credentials.';
          else
            v_err := qr_demo.qr_pick(array['File not found in the SFTP folder.',
                                           'Header row does not match the configured layout.',
                                           'File is empty (0 bytes).']);
            v_disp := 'The import file could not be processed. Check the file and the folder.';
          end if;
        else v_status := 4;
        end if;

        v_dur := case
                   when v_status = 3 then 2 + floor(random() * 58)::int
                   when c.method = 2 then 15 + floor(random() * 165)::int
                   else 30 + floor(random() * 570)::int end;

        insert into qr_runs values (c.region_id, c.config_id, c.import_id, c.method, c.provider_id, v_utc, v_status,
          v_dur, v_exc, v_err, v_disp, case when c.method = 1 then 1 + (random() < 0.1)::int else null end, 0);

        -- Someone in district IT re-runs about half of the failed runs by hand.
        if v_status = 3 and random() < (case when c.kind = 'main' then 0.5 else 0.3 end) then
          v_utc := v_utc + (10 + floor(random() * 30) || ' minutes')::interval;
          if v_utc <= c_now then
            insert into qr_runs values (c.region_id, c.config_id, c.import_id, c.method, c.provider_id, v_utc,
              case when random() < 0.9 then 1 else 2 end, 20 + floor(random() * 200)::int, 0, null, null,
              case when c.method = 1 then 1 else null end,
              case when c.kind = 'main' then c.region_id * 1000 + 3 else 0 end);
          end if;
        end if;
      end loop;
    end loop;
  end loop;

  -- Exception counts for re-runs that came back "Completed with exceptions".
  update qr_runs set exceptions = 1 + floor(random() * 12)::int where status = 2 and exceptions = 0;

  insert into qr_demo."DE_ImportHeader" ("Id","ImportKey","ImportId","ConfigId","RegionId","Status","CreatedBy","CreatedOn","UpdatedOn","ErrorMessage","UpdatedBy","ProcessingMethodId","TotalNumberOfFiles","ExceptionCount","DisplayErrorMessage")
  select row_number() over (order by created_on, config_id),
         qr_demo.qr_uuid('run' || config_id || created_on::text), import_id, config_id, region_id, status, created_by,
         created_on, created_on + (duration_s || ' seconds')::interval, error_message, created_by, method, files,
         case when status = 3 then null else exceptions end, display_error
  from qr_runs;
  get diagnostics v_count_runs = row_count;

  -- -------------------------------------------------------------------------------------------
  -- Exceptions (chained table: no RegionId; reached through DE_ImportHeader)
  -- -------------------------------------------------------------------------------------------
  v_id := 0;
  for r in select "Id", "ImportId", "ExceptionCount", "CreatedOn" from qr_demo."DE_ImportHeader"
           where coalesce("ExceptionCount", 0) > 0 order by "Id" loop
    for v_n in 1 .. r."ExceptionCount" loop
      v_id := v_id + 1;
      insert into qr_demo."DE_ImportException" ("ExceptionId","ImportId","ImportKeyId","ExceptionColumn","ExceptionDescription","CreatedBy","CreatedOn")
      select v_id, r."ImportId", r."Id", e.col, e.descr, 0, r."CreatedOn"
      from (select * from (values
              ('StudentId','Duplicate student ID in the file.'),
              ('Grade','Grade value is not recognized.'),
              ('SiteCode','Site code was not found in SchoolCafé.'),
              ('BirthDate','Birth date is missing.'),
              ('Email','Email address is not valid.'),
              ('EligibilityStatus','Eligibility status is not recognized.'),
              ('HomeSite','Home Site is inactive.')) as t(col, descr)
            order by random() limit 1) e;
    end loop;
  end loop;
  v_count_exc := v_id;

  -- -------------------------------------------------------------------------------------------
  -- PII staging table: adult import rows for recent successful adult runs (obviously fake people)
  -- -------------------------------------------------------------------------------------------
  v_id := 0;
  for r in select h."Id", h."RegionId", h."CreatedOn" from qr_demo."DE_ImportHeader" h
           where h."ImportId" = 2 and h."RegionId" in (101, 102, 103) and h."Status" in (1, 2)
             and h."CreatedOn" >= c_now - interval '45 days' order by h."Id" loop
    for v_n in 1 .. (1 + floor(random() * 5))::int loop
      v_id := v_id + 1;
      insert into qr_demo."DE_UserImport" ("Id","ImportKeyId","UserKey","UserName","AuthenticationMode","FirstName","LastName","MiddleName","Email","WorkPhoneNumber","CellPhoneNumber","UserOrganizationLevel","UserStatus","StateLogin","DistrictLogin","Region","Site","StateRoleList","DistrictRoleList","EmployeeId","ClearEmployeeId")
      select v_id, r."Id", 'EMP-' || lpad(v_id::text, 5, '0'), lower(left(f, 1) || l) || v_id, 'Forms', f, l,
             left(qr_demo.qr_pick(first_names), 1), lower(f || '.' || l || v_id) || '@example.org',
             '(555) 01' || (r."RegionId" - 100) || '-' || lpad((v_id % 10000)::text, 4, '0'),
             '(555) 03' || (r."RegionId" - 100) || '-' || lpad((v_id % 10000)::text, 4, '0'),
             'District', case when random() < 0.92 then 'Active' else 'Locked' end, 'No', 'Yes',
             (select "Name" from qr_demo."PR_Region" where "RegionId" = r."RegionId"),
             (select "SiteName" from qr_demo."PR_Site" where "RegionId" = r."RegionId" order by random() limit 1),
             null, qr_demo.qr_pick(array['Cafeteria Manager','Cashier','Director','Menu Planner']),
             'E' || lpad(v_id::text, 6, '0'), 'E' || lpad(v_id::text, 6, '0')
      from (select qr_demo.qr_pick(first_names) as f, qr_demo.qr_pick(fake_last_names) as l) nm;
    end loop;
  end loop;

  -- -------------------------------------------------------------------------------------------
  -- qr_app reference rows derived from the same district list
  -- -------------------------------------------------------------------------------------------
  insert into qr_app.zip_location (zip, city, state_cd, latitude, longitude) select zip, city, st, lat, lng from qz
  on conflict (zip) do update set city = excluded.city, state_cd = excluded.state_cd,
    latitude = excluded.latitude, longitude = excluded.longitude;
  insert into qr_app.district_calendar (region_id, time_zone, school_years)
  select region_id, tz, jsonb_build_array(
           jsonb_build_object('label', 'SY 2025–26', 'start', sy_prev_start, 'end', sy_prev_end),
           jsonb_build_object('label', 'SY 2026–27', 'start', sy_cur_start, 'end', sy_cur_end))
  from qd
  union all
  select 1, 'America/Chicago', '[{"label":"SY 2025–26","start":"2025-08-14","end":"2026-05-29"},{"label":"SY 2026–27","start":"2026-08-13","end":"2027-05-28"}]'::jsonb
  on conflict (region_id) do update set time_zone = excluded.time_zone, school_years = excluded.school_years;

  return jsonb_build_object(
    'districts', (select count(*) from qd),
    'sites', (select count(*) from qr_demo."PR_Site"),
    'users', (select count(*) from qr_demo."NF_User"),
    'importRuns', v_count_runs,
    'importRunsLast90DaysMain', (select count(*) from qr_demo."DE_ImportHeader" where "RegionId" in (101,102,103) and "CreatedOn" >= c_window_start),
    'importRunsLast90DaysBackground', (select count(*) from qr_demo."DE_ImportHeader" where "RegionId" >= 200 and "CreatedOn" >= c_window_start),
    'importRunsThinHistory', (select count(*) from qr_demo."DE_ImportHeader" where "CreatedOn" < c_window_start),
    'exceptions', v_count_exc,
    'userImportRows', v_id);
end
$fn$;

-- Saved state that Reset demo data restores (settings now; seeded reports, templates and dashboards in later prompts).
create or replace function qr_app.qr_seed_app_state() returns void
language plpgsql set search_path = qr_app, pg_temp as $fn$
begin
  -- Decision 97: off by default. Seeded so the demo shows each state: Cedar Valley partly on, Harbor Point all on,
  -- Mesa Ridge all off (the default).
  insert into qr_app.queriosity_settings (region_id, show_queriosity, chart_view, pivot_view, updated_by, updated_on) values
    (101, true, true, false, 1001, '2026-11-30 15:00+00'),
    (102, true, true, true, 1001, '2026-12-02 16:20+00'),
    (103, false, false, false, null, null)
  on conflict (region_id) do update set show_queriosity = excluded.show_queriosity, chart_view = excluded.chart_view,
    pivot_view = excluded.pivot_view, updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  insert into qr_app.pdf_template_value (region_id, title, subtitle, updated_by, updated_on) values
    (101, 'Cedar Valley Unified', 'Child Nutrition Services', 101003, '2026-10-14 18:00+00'),
    (102, 'Harbor Point Public Schools', 'Food Services Department', 102003, '2026-11-03 13:30+00'),
    (103, '', '', null, null)
  on conflict (region_id) do update set title = excluded.title, subtitle = excluded.subtitle,
    updated_by = excluded.updated_by, updated_on = excluded.updated_on;
  insert into qr_app.notify_list (area, user_ids) values
    ('health', '{1002,1004}'), ('dictionary:DataExchange', '{1003}'), ('dictionary:System', '{1002}')
  on conflict (area) do update set user_ids = excluded.user_ids;
end
$fn$;

insert into qr_app.pdf_template (id, html, placeholders) values (
  'cybersoft-default',
  '<header><h1>{{Title}}</h1><h2>{{Subtitle}}</h2><div>{{ReportName}}</div><div>{{ParametersUsed}}</div></header>'
  || '<footer><span>{{RunDateTime}}</span><span>{{PIINotice}}</span><span>Page {{Page}} of {{PageCount}}</span></footer>',
  array['Title','Subtitle','ReportName','ParametersUsed','RunDateTime','Page','PageCount','PIINotice']
) on conflict (id) do nothing;

select qr_demo.qr_generate_demo_data();
select qr_app.qr_seed_app_state();
