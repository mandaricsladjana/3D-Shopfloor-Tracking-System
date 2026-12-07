/* =============================================================================
   06 · KPI layer — the quality KPIs in SQL, mirroring the Power BI measures
   -----------------------------------------------------------------------------
   rpt.fn_line_kpis(@from, @to) returns one row per line for any period:
     PPM        = defective units / produced × 1,000,000
     FPY %      = passed units / produced × 100
     Scrap %    = scrap units / produced × 100      Rework % = rework units / produced × 100
     COPQ €     = scrap cost + rework cost + customer complaint (external failure) cost
     Status     = worst of (PPM / target PPM, Scrap % / target Scrap %):
                  ≤ 1.00 green · ≤ 1.25 yellow · otherwise red
   The block at the end checks the last-30-days result against the reference
   values produced by the web application's KPI engine (reference-values.json).
   ============================================================================= */
USE [$(DbName)];
GO

CREATE OR ALTER FUNCTION rpt.fn_line_kpis (@from date, @to date)
RETURNS TABLE
AS
RETURN
WITH prod AS (
    SELECT line_id,
           SUM(CAST(units_produced AS bigint)) AS produced, SUM(units_defective) AS defective, SUM(units_passed) AS passed,
           SUM(units_scrap) AS scrap, SUM(units_rework) AS rework,
           SUM(scrap_cost_eur) AS scrap_cost, SUM(rework_cost_eur) AS rework_cost
    FROM dw.fact_production_shift
    WHERE production_date BETWEEN @from AND @to
    GROUP BY line_id
), ext AS (
    SELECT line_id, COUNT(*) AS complaints, SUM(qty_affected) AS complaint_qty, SUM(claim_cost_eur) AS external_cost
    FROM dw.fact_complaint
    WHERE received_on BETWEEN @from AND @to
    GROUP BY line_id
), k AS (
    SELECT l.line_id, l.line_label, l.target_ppm, l.target_scrap_pct, l.target_fpy_pct,
           p.produced, p.defective, p.scrap, p.rework,
           p.defective * 1e6 / NULLIF(p.produced, 0)                 AS ppm,
           p.passed    * 100.0 / NULLIF(p.produced, 0)               AS fpy_pct,
           p.scrap     * 100.0 / NULLIF(p.produced, 0)               AS scrap_pct,
           p.rework    * 100.0 / NULLIF(p.produced, 0)               AS rework_pct,
           p.scrap_cost + p.rework_cost + COALESCE(e.external_cost, 0) AS copq_eur,
           COALESCE(e.complaints, 0)                                  AS complaints,
           COALESCE(e.complaint_qty, 0) * 1e6 / NULLIF(p.produced, 0) AS customer_ppm
    FROM dw.dim_line l
    LEFT JOIN prod p ON p.line_id = l.line_id
    LEFT JOIN ext  e ON e.line_id = l.line_id
)
SELECT *,
       CASE WHEN worst_ratio <= 1 THEN 'green' WHEN worst_ratio <= 1.25 THEN 'yellow' ELSE 'red' END AS status
FROM k
CROSS APPLY (SELECT CASE WHEN ppm / target_ppm >= scrap_pct / target_scrap_pct
                         THEN ppm / target_ppm ELSE scrap_pct / target_scrap_pct END AS worst_ratio) r;
GO

-- ---------- Validation: last 30 days vs the application's reference values ----------
DELETE dq.check_result WHERE layer = 'kpi';

DECLARE @to date = (SELECT MAX(production_date) FROM dw.fact_production_shift);
DECLARE @from date = DATEADD(day, -29, @to);

WITH expected (line_id, ppm, status) AS (
    SELECT * FROM (VALUES
        ('L01', 7525.2, 'green'), ('L02', 10180.0, 'yellow'), ('L03', 15711.6, 'yellow'), ('L04', 9219.9, 'green'),
        ('L05', 19624.5, 'red'),  ('L06', 9802.1, 'green'),   ('L07', 25558.0, 'yellow'), ('L08', 18316.8, 'red'),
        ('L09', 7437.7, 'green'), ('L10', 2458.4, 'green')) v (line_id, ppm, status)
)
INSERT dq.check_result (layer, check_name, expected, actual, status)
SELECT 'kpi', 'PPM & status 30D · ' + e.line_id,
       CONCAT(FORMAT(e.ppm, '0.0', 'en-US'), ' ', e.status),
       CONCAT(FORMAT(ROUND(k.ppm, 1), '0.0', 'en-US'), ' ', k.status),
       CASE WHEN ROUND(k.ppm, 1) = e.ppm AND k.status = e.status THEN 'PASS' ELSE 'FAIL' END
FROM expected e
JOIN rpt.fn_line_kpis(@from, @to) k ON k.line_id = e.line_id;

INSERT dq.check_result (layer, check_name, expected, actual, status)
SELECT 'kpi', 'Plant 30D · produced / defective / COPQ €',
       '635854 / 7170 / 308930',
       CONCAT(SUM(produced), ' / ', SUM(defective), ' / ', CAST(SUM(copq_eur) AS int)),
       CASE WHEN SUM(produced) = 635854 AND SUM(defective) = 7170 AND SUM(copq_eur) = 308930 THEN 'PASS' ELSE 'FAIL' END
FROM rpt.fn_line_kpis(@from, @to);
GO

-- Handy views for ad-hoc analysis in SSMS
CREATE OR ALTER VIEW rpt.vw_line_kpis_last_30d AS
SELECT k.* FROM rpt.fn_line_kpis(
    DATEADD(day, -29, (SELECT MAX(production_date) FROM dw.fact_production_shift)),
    (SELECT MAX(production_date) FROM dw.fact_production_shift)) k;
GO
CREATE OR ALTER VIEW rpt.vw_weekly_plant_trend AS
SELECT d.week_start,
       SUM(CAST(p.units_produced AS bigint))                              AS produced,
       SUM(p.units_defective) * 1e6 / NULLIF(SUM(CAST(p.units_produced AS bigint)), 0) AS ppm,
       SUM(p.units_passed) * 100.0 / NULLIF(SUM(CAST(p.units_produced AS bigint)), 0)  AS fpy_pct,
       SUM(p.scrap_cost_eur + p.rework_cost_eur)                          AS internal_failure_cost_eur
FROM dw.fact_production_shift p
JOIN dw.dim_date d ON d.[date] = p.production_date
GROUP BY d.week_start;
GO
