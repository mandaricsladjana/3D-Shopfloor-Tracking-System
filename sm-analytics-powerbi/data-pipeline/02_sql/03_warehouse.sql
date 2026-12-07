/* =============================================================================
   03 · WAREHOUSE layer (dw) — star schema
   -----------------------------------------------------------------------------
   Dimensions : dim_date, dim_line, dim_shift, dim_category, dim_defect
   Facts      : fact_production_shift   grain = line × day × shift   (MES)
                fact_defect_shift       grain = defect × day × shift (QMS, aggregated from events)
                fact_complaint          grain = complaint            (CRM)
                fact_corrective_action  grain = corrective action    (CAPA) + pre-action baseline
                fact_8d                 grain = 8D report            (CAPA)
   Costs are derived here (units × line unit cost) so every downstream tool
   uses one cost logic.
   ============================================================================= */
USE [$(DbName)];
GO
SET NOCOUNT ON;

DROP TABLE IF EXISTS dw.fact_8d, dw.fact_corrective_action, dw.fact_complaint, dw.fact_defect_shift,
    dw.fact_production_shift, dw.dim_defect, dw.dim_category, dw.dim_shift, dw.dim_line, dw.dim_date;
GO

-- ---------- Dimensions ----------
DECLARE @d0 date = (SELECT MIN(production_date) FROM stg.production_shift);
DECLARE @d1 date = (SELECT MAX(production_date) FROM stg.production_shift);

SELECT
    d.[date],
    DATEADD(day, -(DATEPART(weekday, d.[date]) + @@DATEFIRST - 2) % 7, d.[date]) AS week_start,   -- Monday
    DATEPART(iso_week, d.[date])                                                AS iso_week,
    DATEFROMPARTS(YEAR(d.[date]), MONTH(d.[date]), 1)                           AS month_start,
    FORMAT(d.[date], 'MMM yyyy', 'en-US')                                       AS month_label,
    CAST(CASE WHEN EXISTS (SELECT 1 FROM stg.production_shift p WHERE p.production_date = d.[date]) THEN 1 ELSE 0 END AS bit) AS is_production_day
INTO dw.dim_date
FROM (SELECT DATEADD(day, s.value, @d0) AS [date] FROM GENERATE_SERIES(0, DATEDIFF(day, @d0, @d1)) s) d;
ALTER TABLE dw.dim_date ALTER COLUMN [date] date NOT NULL;
ALTER TABLE dw.dim_date ADD CONSTRAINT pk_dim_date PRIMARY KEY ([date]);

SELECT
    l.line_id, l.line_no, l.line_code,
    'L' + RIGHT('0' + CAST(l.line_no AS varchar(2)), 2)               AS line_short,
    l.area                                                             AS line_name,
    'L' + RIGHT('0' + CAST(l.line_no AS varchar(2)), 2) + ' · ' + l.area AS line_label,
    l.line_type, l.product, l.hall_row, l.hall_slot, l.floor_x_m, l.floor_z_m,
    COALESCE(s.marker_x, l.marker_map_x)                               AS map_x,
    COALESCE(s.marker_y, l.marker_map_y)                               AS map_y,
    l.planned_units_per_shift, l.scrap_unit_cost_eur, l.rework_unit_cost_eur,
    t.target_ppm, t.target_scrap_pct, t.target_rework_pct, t.target_copq_per_unit_eur,
    CAST(100 - t.target_ppm / 10000.0 AS decimal(6, 3))                AS target_fpy_pct   -- FPY target derived from PPM target
INTO dw.dim_line
FROM stg.line l
JOIN stg.quality_target t ON t.line_id = l.line_id AND CAST(SYSDATETIME() AS date) BETWEEN t.valid_from AND t.valid_to
LEFT JOIN stg.shopfloor_line s ON s.line_id = l.line_id;
ALTER TABLE dw.dim_line ALTER COLUMN line_id varchar(10) NOT NULL;
ALTER TABLE dw.dim_line ADD CONSTRAINT pk_dim_line PRIMARY KEY (line_id);

SELECT shift_code, shift_name, start_time + '–' + end_time AS hours, sort_order INTO dw.dim_shift FROM stg.shift;
SELECT category_id, category_name, short_name, sort_order INTO dw.dim_category FROM stg.category;
SELECT defect_code, line_id, description, category_id, workstation, workstation_code, supplier_name INTO dw.dim_defect FROM stg.defect;
GO

-- ---------- Defect fact: QMS events aggregated to defect × day × shift ----------
SELECT
    e.production_date,
    e.shift_code,
    e.defect_code,
    COUNT(*)                                                                     AS occurrences,
    SUM(CASE WHEN e.defect_role = 'PRIMARY' AND e.disposition = 'SCRAP'  THEN 1 ELSE 0 END) AS scrap_units,
    SUM(CASE WHEN e.defect_role = 'PRIMARY' AND e.disposition = 'REWORK' THEN 1 ELSE 0 END) AS rework_units
INTO #defect
FROM stg.defect_event e
GROUP BY e.production_date, e.shift_code, e.defect_code;

SELECT
    x.production_date, x.shift_code, x.defect_code, d.line_id,
    x.occurrences, x.scrap_units, x.rework_units,
    CAST(x.scrap_units  * l.scrap_unit_cost_eur  AS decimal(12, 2)) AS scrap_cost_eur,
    CAST(x.rework_units * l.rework_unit_cost_eur AS decimal(12, 2)) AS rework_cost_eur
INTO dw.fact_defect_shift
FROM #defect x
JOIN dw.dim_defect d ON d.defect_code = x.defect_code
JOIN dw.dim_line   l ON l.line_id     = d.line_id;
DROP TABLE #defect;

-- ---------- Production fact: MES counts + QMS occurrence totals ----------
SELECT
    p.line_id, p.production_date, p.shift_code,
    p.units_produced,
    p.units_nok                                                       AS units_defective,
    p.units_produced - p.units_nok                                    AS units_passed,
    p.units_scrap, p.units_rework,
    COALESCE(o.occurrences, 0)                                        AS defect_occurrences,
    CAST(p.units_scrap  * l.scrap_unit_cost_eur  AS decimal(12, 2))   AS scrap_cost_eur,
    CAST(p.units_rework * l.rework_unit_cost_eur AS decimal(12, 2))   AS rework_cost_eur
INTO dw.fact_production_shift
FROM stg.production_shift p
JOIN dw.dim_line l ON l.line_id = p.line_id
LEFT JOIN (SELECT line_id, production_date, shift_code, SUM(occurrences) AS occurrences
           FROM dw.fact_defect_shift GROUP BY line_id, production_date, shift_code) o
       ON o.line_id = p.line_id AND o.production_date = p.production_date AND o.shift_code = p.shift_code;

-- ---------- Complaints, 8D ----------
SELECT complaint_no, line_id, received_on, defect_code, customer_name, qty_affected, claim_cost_eur, supplier_related, linked_8d
INTO dw.fact_complaint FROM stg.complaint;

SELECT report_id, line_id, defect_code, trigger_source, opened_on, due_on, closed_on, planned_duration_days, complaint_no
INTO dw.fact_8d FROM stg.eight_d;

-- ---------- Corrective actions + pre-action baseline ----------
-- The effectiveness check compares the defect rate after closure with the rate
-- in the 42 days before the action was opened. The "before" half is fixed per
-- action, so it is computed once here; the "after" half depends on the report
-- period and is computed in DAX.
SELECT
    a.ca_id, a.line_id, a.defect_code, a.trigger_source, a.action_description, a.owner_department,
    a.opened_on, a.due_on, a.closed_on, a.linked_8d,
    COALESCE((SELECT SUM(f.occurrences) FROM dw.fact_defect_shift f
              WHERE f.defect_code = a.defect_code
                AND f.production_date BETWEEN DATEADD(day, -42, a.opened_on) AND DATEADD(day, -1, a.opened_on)), 0) AS pre_occurrences,
    COALESCE((SELECT SUM(p.units_produced) FROM dw.fact_production_shift p
              WHERE p.line_id = a.line_id
                AND p.production_date BETWEEN DATEADD(day, -42, a.opened_on) AND DATEADD(day, -1, a.opened_on)), 0) AS pre_produced
INTO dw.fact_corrective_action
FROM stg.corrective_action a;
GO

INSERT dq.pipeline_log (step, object_name, row_count)
SELECT '03 warehouse', t.name, SUM(p.rows)
FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
WHERE t.schema_id = SCHEMA_ID('dw')
GROUP BY t.name;
GO
