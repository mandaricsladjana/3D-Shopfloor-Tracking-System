/* =============================================================================
   05 · SEMANTIC layer (rpt) — the contract with Power BI
   -----------------------------------------------------------------------------
   One view per Power BI model table, with exactly the column names and grain
   the model expects. The runner exports these views to the 03_model_ready CSV files;
   the Power BI model can read those files (DataFolder parameter) or query the
   views directly.
   ============================================================================= */
USE [$(DbName)];
GO

CREATE OR ALTER VIEW rpt.Line AS
SELECT line_id AS LineID, line_no AS [LineNo], line_code AS LineCode, line_short AS LineShort, line_name AS LineName,
       line_label AS LineLabel, line_type AS LineType, product AS Product,
       scrap_unit_cost_eur AS ScrapUnitCost, rework_unit_cost_eur AS ReworkUnitCost,
       target_ppm AS TargetPPM, target_scrap_pct AS TargetScrapPct, target_rework_pct AS TargetReworkPct,
       target_copq_per_unit_eur AS TargetCOPQPerUnit, target_fpy_pct AS TargetFPYPct, map_x AS MapX, map_y AS MapY
FROM dw.dim_line;
GO
CREATE OR ALTER VIEW rpt.Issue AS
SELECT defect_code AS IssueCode, line_id AS LineID, description AS Description, category_id AS CategoryID,
       workstation AS Workstation, workstation_code AS WorkstationCode, supplier_name AS Supplier
FROM dw.dim_defect;
GO
CREATE OR ALTER VIEW rpt.Category AS
SELECT category_id AS CategoryID, category_name AS Category, short_name AS CategoryShort, sort_order AS SortOrder
FROM dw.dim_category;
GO
CREATE OR ALTER VIEW rpt.Shift AS
SELECT shift_code AS ShiftID, shift_name AS Shift, hours AS Hours, sort_order AS SortOrder
FROM dw.dim_shift;
GO
CREATE OR ALTER VIEW rpt.Production AS
SELECT line_id AS LineID, production_date AS [Date], shift_code AS ShiftID, units_produced AS Produced,
       units_defective AS Defective, units_passed AS Passed, units_scrap AS Scrap, units_rework AS Rework,
       defect_occurrences AS Occurrences, scrap_cost_eur AS ScrapCost, rework_cost_eur AS ReworkCost
FROM dw.fact_production_shift;
GO
CREATE OR ALTER VIEW rpt.DefectDetail AS
SELECT production_date AS [Date], shift_code AS ShiftID, defect_code AS IssueCode, occurrences AS Occurrences,
       scrap_units AS ScrapUnits, rework_units AS ReworkUnits, scrap_cost_eur AS ScrapCost, rework_cost_eur AS ReworkCost
FROM dw.fact_defect_shift;
GO
CREATE OR ALTER VIEW rpt.Complaints AS
SELECT complaint_no AS ComplaintID, line_id AS LineID, received_on AS [Date], defect_code AS IssueCode,
       customer_name AS Customer, qty_affected AS Qty, claim_cost_eur AS Cost,
       CASE WHEN supplier_related = 1 THEN 'Yes' ELSE 'No' END AS SupplierRelated, linked_8d AS EightDID
FROM dw.fact_complaint;
GO
CREATE OR ALTER VIEW rpt.CorrectiveActions AS
SELECT ca_id AS CAID, line_id AS LineID, defect_code AS IssueCode, trigger_source AS Source,
       action_description AS [Action], owner_department AS [Owner], opened_on AS Opened, due_on AS Due,
       closed_on AS Closed, linked_8d AS EightDID, pre_occurrences AS PreOccurrences, pre_produced AS PreProduced
FROM dw.fact_corrective_action;
GO
CREATE OR ALTER VIEW rpt.EightD AS
SELECT report_id AS EightDID, line_id AS LineID, defect_code AS IssueCode, trigger_source AS Source,
       opened_on AS Opened, due_on AS Due, closed_on AS Closed, planned_duration_days AS PlannedDays,
       complaint_no AS ComplaintID
FROM dw.fact_8d;
GO
