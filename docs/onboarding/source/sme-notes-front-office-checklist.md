# implementation questionNaire

This document contains some of the information required to complete your SchoolCafé Front Office implementation.  The front office modules include POS, Student Eligibility, and FamilyHub.  Please complete all fields and return to your assigned project mentor.  If there is a question which is unclear, please answer to the best of your ability and your project mentor will review with you in more detail as necessary.

## go live dates

- What is the first day you would like to accept online applications/income surveys? – set date in system settings for code ONLINEFREor ONFRELAST depending on date

- What is the first day you would like to accept online payments? – this is family hub setting, can’t be done manually, note: ask system if they can update in family hub

- What is the first day you would like to begin serving using the POS? – used for project timeline, no system update

## eligibility

- Does your district accept applications? – Yes/No, used for project management, no automation, should automatically be enabled by licensing. so if they have eligibility license, can do it. can do both applications and income surveys or either

- Does your district accept income surveys? – same answer

- What day does your grace period end? – Select academic year and then set start and end for that year and apply to all sites, has dependency on sites on system > Program Management page Carryover Eligibity tab

- When processing applications will you need the option to back-date? – get values from the system setting, BCKDATELG in system settings

- When processing a DC File will you need the option to back-date or use eligibility start date in the file? - get values from the system setting, system settings, DCEFCTDT in system settings

- Do you want to give parents additional days to apply after benefits have expired? – Yes/No if they say no to the first question, ignore next two

  - If yes, does this apply only when the grace period has expired? ADACDUGRCP in system settings

  - Does this apply when back dating applications and a student loses benefits? ADACBDAPP in system settings. if they say no to the first question, ignore next two

- Do you need child income to appear on applications? – yes,no. USECHLDINC in system settings

- Are you able to confirm the case number format for SNAP and TANF for the state? – goal is to copy from another state, but sometimes need to ask. may just let expert care handle manually, customer doesn’t really know. can show a copy from state button, that shows these values from districts in the same state and allows the user to see what is normally done and just copy/apply from one and write to these values in the system settings.

## FamilyHUB

- Do you want to allow a parent to transfer funds between student accounts online? – Family Hub (FH), true/false field: Allow parents to transfer funds between students.

- Do you want to allow a parent to request a refund? – FH, true/false field: Allow parents to request refunds.

- Do you want to allow a parent to place a la carte restrictions on a student’s account? – FH, true/false field: Allow parents to setup purchase restrictions for students on their account. Note: there are 2 buttons for payment functionality and automatic payments. leave them alone to their default values when creating

- Do you want to allow a parent to place limits on the dollar amount a student can spend in a day, week, or month? - Yes/No, ALACASREST in SC System Settings (not family hub)

- Can a staff member create an account? – FH, Yes/No, 2 fields: Allow Staff to Register, Allow Staff to Connect to their Cafeteria Account. go ahead and break these out as separate questions

- What is the email of the financial contact to receive weekly payment reports? – FH, email address: Financials contact email address(es). Field name shows possible pluraral, so follow the same rules as that field in FH

## Accountability/POS

- Are meals claimed at the enrollment site or serving site? – yes/no ALLSCHMEAL in system settings

- What is your attendance factor or average daily attendance? – if AF, set that value in the config for all sites. if ADA, then they need to go to the screen. so first ask which they do, then if AF, what percent then auto populate.

- Would you like to enable a principal account option on the POS?  Principal Account Available on POS yes/no, all sites on site configuration screen POS Configuration tab

  - If yes, are a la carte purchases allowed to be charged to the principal account? Site configuration screen, Allow Ala-Carte sales to Principal Account field on site configuration screen POS Configuration tab

- Are visitors allowed to charge meals to student accounts? Site configuration screen, Allow charging of visitors to patron accounts field

- Do you have any sites that share a cafeteria, but are claimed separately? – yes/no, which ones are claimed together, allow to pick n number of sites that are grouped together. so can have n of n. therefore, on the screen allow to multi-select sites as a grouping and do over and over. the support user will then manually go and set this, no automation

- Do you have any sites that are served separately, but are claimed together? same as claimed but for served and need to know which is the parent site that info roles into

- Is your district CEP or Provision II?  - yes/no. if no, do nothing. if yes, they need to manually fill out the page https://login.schoolcafe.com/system/Special-Assistance-Program . show a badge if they haven’t done anything and put a message of what they will need to get started. no automation

- Does the district receive the additional .09 performance-based incentive? – yes/no. if yes, add automatically (see the +new, don’t need ending month, just start date which can be today and the .09 value) on the system > reimbursement rates config screen.

- What reimbursable programs does the district participate in? (Example: SBP, NSLP, CACFP) – cannot automate, badge if configured, maybe show completion check on https://qa.perseusedge.com/system/Program-Configuration to see if any have a Yes in the configured column

  - For NSLP, which applies: under 60%, over 60%, or Max rate?

- Do you allow POS sessions to have a variance when closing out? MAXAMTRC yes/no, if yes, show number, else value is 0 in system settings

  - If yes, what is the amount? - number

- Would you like deposit splits to display required fields for external bank bag number or external deposit slip number? yes/no ADDBANKBAG in system settings

- What is the maximum amount a student’s balance can go negative when purchasing a meal?

- What is the maximum amount a student’s balance can go negative when purchasing a la carte items?

- What is the maximum amount adult’s balance can go negative when purchasing a meal?

- What is the maximum amount adult’s balance can go negative when purchasing a la carte items?

  - for above four. student = free, paid, reduced. Adult = staff and prog adult. ignore visitor, values: unlimited or a number

- Are there circumstances when a cashier will need to override these amounts? – BABECL yes/no, if yes, show drop down with values from system/config in system settings

- Will you be using SchoolCafé to track Meals per Labor Hour? yes/no, if no, do nothing. if yes, allow to manually navigate to https://qa.perseusedge.com/accountability/Labor-Hours/ and they can do it themselves. show info on settings completion???

# next steps

- After all information has been completed, please return this document to your project mentor to schedule a meeting to complete the remaining implementation tasks.  Additional implementation tasks will include creating users, creating sites, creating menu grids, adding student allergens, as well as several other tasks.

- Confirm all Data Exchange Documents have also been provided to your project mentor.

- Schedule training courses.  Listed below are the training courses, duration, and attendees.  During your meeting with the project mentor you will soon begin to schedule these courses.

| POS Training Courses |  |  |
|---|---|---|
| Training Course | Duration | Attendees |
| Course 1: Cashier/POS | 2 hours | Cashiers, Managers, Admins |
| Course 2: Manager and End of Day | 2 hours | Managers, Admins |
| Course 3: Reports | 1 hour | Admins |
| Course 4: End of Month | 1 hour | Admins |
| Course 5: Q&A | As Needed | As Needed |

| Student Eligibility Training Courses |  |  |
|---|---|---|
| Training Course | Duration | Attendees |
| Course 1: Direct Approvals, Letter Templates, and Students | 1 hour | Admins |
| Course 2: Applications | 1 hour | Admins |
| Course 3: Q&A | As Needed | As Needed |


<!-- images in source: 8 -->