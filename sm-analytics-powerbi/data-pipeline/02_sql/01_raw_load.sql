/* =============================================================================
   01 · RAW layer — land the source extracts exactly as delivered
   -----------------------------------------------------------------------------
   Every column is text: typing and cleaning happen in staging, so a bad value
   never stops the load and the raw table stays an audit copy of the source.
   sqlcmd variables: DbName, SourceDir (folder readable by the SQL Server service)
   ============================================================================= */
USE [$(DbName)];
GO
SET NOCOUNT ON;

DROP TABLE IF EXISTS raw.mes_production_shift_report, raw.qms_defect_events, raw.crm_customer_complaints,
    raw.capa_corrective_actions, raw.capa_8d_reports, raw.md_production_lines, raw.md_quality_targets,
    raw.md_defect_catalogue, raw.md_defect_categories, raw.md_shifts, raw.md_workstations, raw.shopfloor_layout;

-- MES · production shift report (semicolon-separated, German date format)
CREATE TABLE raw.mes_production_shift_report (
    record_id varchar(20), plant_code varchar(10), line_code varchar(20), production_date varchar(20),
    shift_code varchar(10), units_produced varchar(20), units_nok varchar(20), units_scrap varchar(20),
    units_rework varchar(20), export_batch_ts varchar(30));
-- QMS · defect event log
CREATE TABLE raw.qms_defect_events (
    event_id varchar(20), detected_at varchar(30), shift_code varchar(10), line_code varchar(20),
    workstation_code varchar(10), defect_code varchar(20), defect_role varchar(20), disposition varchar(20),
    inspector_id varchar(20));
-- CRM · customer complaints
CREATE TABLE raw.crm_customer_complaints (
    complaint_no varchar(20), received_on varchar(20), customer_name varchar(100), responsible_line varchar(10),
    defect_code varchar(20), qty_affected varchar(20), claim_cost_eur varchar(20), supplier_related varchar(5),
    linked_8d varchar(20));
-- CAPA · corrective actions and 8D reports
CREATE TABLE raw.capa_corrective_actions (
    ca_id varchar(20), line_id varchar(10), defect_code varchar(20), trigger_source varchar(40),
    action_description varchar(200), owner_department varchar(60), opened_on varchar(20), due_on varchar(20),
    closed_on varchar(20), linked_8d varchar(20));
CREATE TABLE raw.capa_8d_reports (
    report_id varchar(20), line_id varchar(10), defect_code varchar(20), trigger_source varchar(40),
    opened_on varchar(20), due_on varchar(20), closed_on varchar(20), planned_duration_days varchar(10),
    complaint_no varchar(20));
-- Master data
CREATE TABLE raw.md_production_lines (
    line_id varchar(10), line_no varchar(5), line_code varchar(20), area varchar(40), line_type varchar(20),
    product varchar(80), hall_row varchar(10), hall_slot varchar(5), floor_x_m varchar(10), floor_z_m varchar(10),
    marker_map_x varchar(20), marker_map_y varchar(20), planned_units_per_shift varchar(10),
    scrap_unit_cost_eur varchar(20), rework_unit_cost_eur varchar(20));
CREATE TABLE raw.md_quality_targets (
    line_id varchar(10), valid_from varchar(20), valid_to varchar(20), target_ppm varchar(20),
    target_scrap_pct varchar(20), target_rework_pct varchar(20), target_copq_per_unit_eur varchar(20),
    target_fpy_pct varchar(20));
CREATE TABLE raw.md_defect_catalogue (
    defect_code varchar(20), line_id varchar(10), description varchar(120), category_id varchar(20),
    workstation varchar(60), supplier_name varchar(60));
CREATE TABLE raw.md_defect_categories (
    category_id varchar(20), category_name varchar(60), short_name varchar(30), sort_order varchar(5),
    scrap_probability varchar(10));
CREATE TABLE raw.md_shifts (shift_code varchar(5), shift_name varchar(20), start_time varchar(10), end_time varchar(10), sort_order varchar(5));
CREATE TABLE raw.md_workstations (line_type varchar(20), workstation_code varchar(10), workstation_name varchar(60), sequence varchar(5));
CREATE TABLE raw.shopfloor_layout (document varchar(max));
GO

-- ---------- Bulk load (CSV, UTF-8) ----------
BULK INSERT raw.mes_production_shift_report FROM '$(SourceDir)\mes_production_shift_report.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ';', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001', TABLOCK);
BULK INSERT raw.qms_defect_events FROM '$(SourceDir)\qms_defect_events.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001', TABLOCK);
BULK INSERT raw.crm_customer_complaints FROM '$(SourceDir)\crm_customer_complaints.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.capa_corrective_actions FROM '$(SourceDir)\capa_corrective_actions.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.capa_8d_reports FROM '$(SourceDir)\capa_8d_reports.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_production_lines FROM '$(SourceDir)\md_production_lines.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_quality_targets FROM '$(SourceDir)\md_quality_targets.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_defect_catalogue FROM '$(SourceDir)\md_defect_catalogue.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_defect_categories FROM '$(SourceDir)\md_defect_categories.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_shifts FROM '$(SourceDir)\md_shifts.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');
BULK INSERT raw.md_workstations FROM '$(SourceDir)\md_workstations.csv'
    WITH (FORMAT = 'CSV', FIRSTROW = 2, FIELDTERMINATOR = ',', ROWTERMINATOR = '0x0d0a', CODEPAGE = '65001');

-- Shopfloor layout arrives as a JSON document (digital-twin metadata)
INSERT raw.shopfloor_layout (document)
SELECT CAST(BulkColumn AS varchar(max)) FROM OPENROWSET(BULK '$(SourceDir)\shopfloor_layout.json', SINGLE_BLOB) AS j;
GO

INSERT dq.pipeline_log (step, object_name, row_count)
SELECT '01 raw load', t.name, SUM(p.rows)
FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
WHERE t.schema_id = SCHEMA_ID('raw')
GROUP BY t.name;
GO
