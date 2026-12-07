/* =============================================================================
   04 · DATA QUALITY & RECONCILIATION
   -----------------------------------------------------------------------------
   Every check writes one row to dq.check_result. Severity:
     FAIL  – blocks the load (the runner stops and nothing is exported)
     INFO  – measured cleaning effect, documented for the audit trail
   ============================================================================= */
USE [$(DbName)];
GO
SET NOCOUNT ON;

DROP TABLE IF EXISTS dq.check_result;
CREATE TABLE dq.check_result (
    check_id     int IDENTITY PRIMARY KEY,
    layer        varchar(10)  NOT NULL,
    check_name   varchar(120) NOT NULL,
    expected     varchar(40)  NULL,
    actual       varchar(40)  NULL,
    status       varchar(4)   NOT NULL,   -- PASS / FAIL / INFO
    checked_at   datetime2(0) NOT NULL DEFAULT SYSDATETIME()
);
GO

-- helper: zero-violation rule
CREATE OR ALTER PROCEDURE dq.assert_zero @layer varchar(10), @name varchar(120), @violations int
AS
INSERT dq.check_result (layer, check_name, expected, actual, status)
VALUES (@layer, @name, '0', CAST(@violations AS varchar(40)), CASE WHEN @violations = 0 THEN 'PASS' ELSE 'FAIL' END);
GO

DECLARE @n int;

-- ---------- Cleaning effects (INFO) ----------
INSERT dq.check_result (layer, check_name, expected, actual, status)
SELECT 'stg', 'R4 MES re-transmitted rows removed', NULL,
       CAST((SELECT COUNT(*) FROM raw.mes_production_shift_report) - (SELECT COUNT(*) FROM stg.production_shift) AS varchar(40)), 'INFO'
UNION ALL
SELECT 'stg', 'R3 shift codes normalised (case / whitespace)', NULL,
       CAST((SELECT COUNT(*) FROM raw.mes_production_shift_report WHERE shift_code <> UPPER(TRIM(shift_code)) COLLATE Latin1_General_100_CS_AS_SC_UTF8) AS varchar(40)), 'INFO'
UNION ALL
SELECT 'stg', 'R5 dispositions normalised (casing)', NULL,
       CAST((SELECT COUNT(*) FROM raw.qms_defect_events WHERE disposition <> UPPER(disposition) COLLATE Latin1_General_100_CS_AS_SC_UTF8) AS varchar(40)), 'INFO'
UNION ALL
SELECT 'stg', 'R6 QMS training events excluded', NULL,
       CAST((SELECT COUNT(*) FROM raw.qms_defect_events WHERE TRIM(line_code) = 'TEST') AS varchar(40)), 'INFO'
UNION ALL
SELECT 'stg', 'R7 night-shift events re-dated to production day', NULL,
       CAST((SELECT COUNT(*) FROM stg.defect_event WHERE production_date <> CAST(detected_at AS date)) AS varchar(40)), 'INFO';

-- ---------- Typing (FAIL) ----------
SELECT @n = COUNT(*) FROM stg.production_shift
 WHERE production_date IS NULL OR units_produced IS NULL OR units_nok IS NULL OR units_scrap IS NULL OR units_rework IS NULL;
EXEC dq.assert_zero 'stg', 'MES rows with untypable dates or counts', @n;

SELECT @n = COUNT(*) FROM stg.defect_event WHERE detected_at IS NULL OR production_date IS NULL;
EXEC dq.assert_zero 'stg', 'QMS events with untypable timestamps', @n;

SELECT @n = COUNT(*) FROM stg.production_shift WHERE shift_code NOT IN (SELECT shift_code FROM stg.shift);
EXEC dq.assert_zero 'stg', 'MES rows with unknown shift code', @n;

-- ---------- Business rules (FAIL) ----------
SELECT @n = COUNT(*) FROM stg.production_shift WHERE units_nok <> units_scrap + units_rework;
EXEC dq.assert_zero 'stg', 'MES: NOK units <> scrap + rework', @n;

SELECT @n = COUNT(*) FROM stg.production_shift WHERE units_nok > units_produced OR units_produced <= 0;
EXEC dq.assert_zero 'stg', 'MES: NOK > produced or produced <= 0', @n;

SELECT @n = COUNT(*) FROM stg.defect_event
 WHERE NOT ((defect_role = 'PRIMARY' AND disposition IN ('SCRAP', 'REWORK')) OR (defect_role = 'SECONDARY' AND disposition IS NULL));
EXEC dq.assert_zero 'stg', 'QMS: role/disposition combination invalid', @n;

SELECT @n = COUNT(*) FROM stg.production_shift WHERE DATEDIFF(day, '19000107', production_date) % 7 = 0;  -- 1900-01-07 was a Sunday (independent of DATEFIRST/language)
EXEC dq.assert_zero 'stg', 'MES: production booked on a Sunday', @n;

SELECT @n = COUNT(*) FROM stg.corrective_action WHERE due_on < opened_on OR closed_on < opened_on;
EXEC dq.assert_zero 'stg', 'CAPA: due/closed date before opened date', @n;

-- ---------- Referential integrity (FAIL) ----------
SELECT @n = COUNT(*) FROM stg.defect_event e WHERE NOT EXISTS (SELECT 1 FROM stg.defect d WHERE d.defect_code = e.defect_code AND d.line_id = e.line_id);
EXEC dq.assert_zero 'dw', 'QMS events with defect code not in catalogue for that line', @n;

SELECT @n = COUNT(*) FROM stg.defect d WHERE NOT EXISTS (SELECT 1 FROM stg.category c WHERE c.category_id = d.category_id);
EXEC dq.assert_zero 'dw', 'Catalogue defects with unknown category', @n;

SELECT @n = COUNT(*) FROM stg.complaint c WHERE NOT EXISTS (SELECT 1 FROM stg.defect d WHERE d.defect_code = c.defect_code);
EXEC dq.assert_zero 'dw', 'Complaints with unknown defect code', @n;

SELECT @n = COUNT(*) FROM stg.complaint c WHERE c.linked_8d IS NULL OR NOT EXISTS (SELECT 1 FROM stg.eight_d e WHERE e.report_id = c.linked_8d);
EXEC dq.assert_zero 'dw', 'Complaints without a valid 8D report', @n;

SELECT @n = COUNT(*) FROM stg.corrective_action a WHERE a.linked_8d IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stg.eight_d e WHERE e.report_id = a.linked_8d);
EXEC dq.assert_zero 'dw', 'Corrective actions pointing to a missing 8D', @n;

SELECT @n = COUNT(*) FROM stg.line l WHERE NOT EXISTS (SELECT 1 FROM stg.shopfloor_line s WHERE s.line_id = l.line_id);
EXEC dq.assert_zero 'dw', 'Lines missing from the shopfloor layout', @n;

-- ---------- Cross-system reconciliation MES ↔ QMS (FAIL) ----------
-- Every defective unit reported by MES must have exactly one PRIMARY defect event in QMS,
-- and the dispositions must agree, shift by shift.
SELECT @n = COUNT(*)
FROM stg.production_shift p
FULL JOIN (SELECT line_id, production_date, shift_code,
                  SUM(CASE WHEN defect_role = 'PRIMARY' THEN 1 ELSE 0 END)                         AS prim,
                  SUM(CASE WHEN defect_role = 'PRIMARY' AND disposition = 'SCRAP' THEN 1 ELSE 0 END)  AS scrap,
                  SUM(CASE WHEN defect_role = 'PRIMARY' AND disposition = 'REWORK' THEN 1 ELSE 0 END) AS rework
           FROM stg.defect_event GROUP BY line_id, production_date, shift_code) q
  ON q.line_id = p.line_id AND q.production_date = p.production_date AND q.shift_code = p.shift_code
WHERE COALESCE(p.units_nok, -1) <> COALESCE(q.prim, 0)
   OR COALESCE(p.units_scrap, -1) <> COALESCE(q.scrap, 0)
   OR COALESCE(p.units_rework, -1) <> COALESCE(q.rework, 0);
EXEC dq.assert_zero 'dw', 'MES vs QMS: shifts where NOK / scrap / rework disagree', @n;

-- Control totals source → warehouse
INSERT dq.check_result (layer, check_name, expected, actual, status)
SELECT 'dw', 'Control total: units produced (stg → dw)',
       CAST(s.v AS varchar(40)), CAST(d.v AS varchar(40)), CASE WHEN s.v = d.v THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT SUM(CAST(units_produced AS bigint)) v FROM stg.production_shift) s,
     (SELECT SUM(CAST(units_produced AS bigint)) v FROM dw.fact_production_shift) d
UNION ALL
SELECT 'dw', 'Control total: defect occurrences (stg events → dw)',
       CAST(s.v AS varchar(40)), CAST(d.v AS varchar(40)), CASE WHEN s.v = d.v THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT COUNT(*) v FROM stg.defect_event) s,
     (SELECT SUM(occurrences) v FROM dw.fact_defect_shift) d
UNION ALL
SELECT 'dw', 'Control total: scrap cost € (production fact = defect fact)',
       CAST(s.v AS varchar(40)), CAST(d.v AS varchar(40)), CASE WHEN s.v = d.v THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT SUM(scrap_cost_eur) v FROM dw.fact_production_shift) s,
     (SELECT SUM(scrap_cost_eur) v FROM dw.fact_defect_shift) d;
GO

INSERT dq.pipeline_log (step, object_name, row_count)
SELECT '04 data quality', status, COUNT(*) FROM dq.check_result GROUP BY status;
GO
