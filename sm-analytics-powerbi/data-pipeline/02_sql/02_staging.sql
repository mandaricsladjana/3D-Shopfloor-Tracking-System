/* =============================================================================
   02 · STAGING layer — type, clean, de-duplicate, harmonise
   -----------------------------------------------------------------------------
   Cleaning rules applied here (each one is measured in 04_data_quality.sql):
     R1  MES line codes "LINE-01"  → conformed line id "L01"
     R2  MES dates "DD.MM.YYYY"     → date (style 104)
     R3  shift codes trimmed + upper-cased (" a " → "A")
     R4  MES re-transmissions: keep the latest export batch per line/date/shift
     R5  QMS dispositions upper-cased ("Scrap"/"scrap" → "SCRAP"), blank → NULL
     R6  QMS training-line events (line "TEST") excluded
     R7  QMS business date: night shift C events after midnight belong to the
         production day on which the shift started
     R8  empty strings → NULL, numbers/dates typed with TRY_CAST
   ============================================================================= */
USE [$(DbName)];
GO
SET NOCOUNT ON;

DROP TABLE IF EXISTS stg.production_shift, stg.defect_event, stg.complaint, stg.corrective_action, stg.eight_d,
    stg.line, stg.quality_target, stg.defect, stg.category, stg.shift, stg.workstation, stg.shopfloor_line;
GO

-- ---------- MES production (R1–R4, R8) ----------
WITH typed AS (
    SELECT
        TRY_CAST(record_id AS int)                                    AS record_id,
        'L' + RIGHT(TRIM(line_code), 2)                               AS line_id,          -- R1
        TRY_CONVERT(date, TRIM(production_date), 104)                 AS production_date,  -- R2
        UPPER(TRIM(shift_code))                                       AS shift_code,       -- R3
        TRY_CAST(units_produced AS int)                               AS units_produced,
        TRY_CAST(units_nok      AS int)                               AS units_nok,
        TRY_CAST(units_scrap    AS int)                               AS units_scrap,
        TRY_CAST(units_rework   AS int)                               AS units_rework,
        TRY_CAST(export_batch_ts AS datetime2(0))                     AS export_batch_ts
    FROM raw.mes_production_shift_report
), ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY line_id, production_date, shift_code
                                 ORDER BY export_batch_ts DESC, record_id DESC) AS rn   -- R4
    FROM typed
)
SELECT record_id,
       ISNULL(line_id, '') AS line_id, ISNULL(production_date, '19000101') AS production_date, ISNULL(shift_code, '') AS shift_code,  -- ISNULL → NOT NULL key columns
       units_produced, units_nok, units_scrap, units_rework, export_batch_ts
INTO stg.production_shift
FROM ranked
WHERE rn = 1;
ALTER TABLE stg.production_shift ADD CONSTRAINT pk_stg_production_shift PRIMARY KEY (line_id, production_date, shift_code);

-- ---------- QMS defect events (R3, R5–R8) ----------
SELECT
    ISNULL(TRIM(event_id), '')                                        AS event_id,
    TRY_CAST(detected_at AS datetime2(0))                             AS detected_at,
    CASE WHEN UPPER(TRIM(shift_code)) = 'C' AND DATEPART(hour, TRY_CAST(detected_at AS datetime2(0))) < 6
         THEN DATEADD(day, -1, CAST(TRY_CAST(detected_at AS datetime2(0)) AS date))
         ELSE CAST(TRY_CAST(detected_at AS datetime2(0)) AS date) END AS production_date,  -- R7
    UPPER(TRIM(shift_code))                                           AS shift_code,
    TRIM(line_code)                                                   AS line_id,
    TRIM(workstation_code)                                            AS workstation_code,
    TRIM(defect_code)                                                 AS defect_code,
    UPPER(TRIM(defect_role))                                          AS defect_role,
    NULLIF(UPPER(TRIM(disposition)), '')                              AS disposition,      -- R5
    TRIM(inspector_id)                                                AS inspector_id
INTO stg.defect_event
FROM raw.qms_defect_events
WHERE TRIM(line_code) <> 'TEST';                                                           -- R6
ALTER TABLE stg.defect_event ADD CONSTRAINT pk_stg_defect_event PRIMARY KEY (event_id);

-- ---------- CRM complaints ----------
SELECT
    complaint_no,
    TRY_CONVERT(date, received_on, 23)            AS received_on,
    customer_name,
    responsible_line                               AS line_id,
    defect_code,
    TRY_CAST(qty_affected AS int)                  AS qty_affected,
    TRY_CAST(claim_cost_eur AS decimal(12, 2))     AS claim_cost_eur,
    CAST(CASE WHEN supplier_related = 'Y' THEN 1 ELSE 0 END AS bit) AS supplier_related,
    NULLIF(linked_8d, '')                          AS linked_8d
INTO stg.complaint
FROM raw.crm_customer_complaints;

-- ---------- CAPA ----------
SELECT
    ca_id, line_id, defect_code, trigger_source, action_description, owner_department,
    TRY_CONVERT(date, opened_on, 23)               AS opened_on,
    TRY_CONVERT(date, due_on, 23)                  AS due_on,
    TRY_CONVERT(date, NULLIF(closed_on, ''), 23)   AS closed_on,
    NULLIF(linked_8d, '')                          AS linked_8d
INTO stg.corrective_action
FROM raw.capa_corrective_actions;

SELECT
    report_id, line_id, defect_code, trigger_source,
    TRY_CONVERT(date, opened_on, 23)               AS opened_on,
    TRY_CONVERT(date, due_on, 23)                  AS due_on,
    TRY_CONVERT(date, NULLIF(closed_on, ''), 23)   AS closed_on,
    TRY_CAST(planned_duration_days AS int)         AS planned_duration_days,
    NULLIF(complaint_no, '')                       AS complaint_no
INTO stg.eight_d
FROM raw.capa_8d_reports;

-- ---------- Master data ----------
SELECT
    line_id, TRY_CAST(line_no AS int) AS line_no, line_code, area, line_type, product, hall_row,
    TRY_CAST(hall_slot AS int)                   AS hall_slot,
    TRY_CAST(floor_x_m AS decimal(6, 2))         AS floor_x_m,
    TRY_CAST(floor_z_m AS decimal(6, 2))         AS floor_z_m,
    TRY_CAST(marker_map_x AS decimal(9, 5))      AS marker_map_x,
    TRY_CAST(marker_map_y AS decimal(9, 5))      AS marker_map_y,
    TRY_CAST(planned_units_per_shift AS int)     AS planned_units_per_shift,
    TRY_CAST(scrap_unit_cost_eur AS decimal(10, 2))  AS scrap_unit_cost_eur,
    TRY_CAST(rework_unit_cost_eur AS decimal(10, 2)) AS rework_unit_cost_eur
INTO stg.line
FROM raw.md_production_lines;

SELECT
    line_id,
    TRY_CONVERT(date, valid_from, 23)                       AS valid_from,
    TRY_CONVERT(date, valid_to, 23)                         AS valid_to,
    TRY_CAST(target_ppm AS int)                             AS target_ppm,
    TRY_CAST(target_scrap_pct AS decimal(6, 3))             AS target_scrap_pct,
    TRY_CAST(target_rework_pct AS decimal(6, 3))            AS target_rework_pct,
    TRY_CAST(target_copq_per_unit_eur AS decimal(8, 3))     AS target_copq_per_unit_eur,
    TRY_CAST(target_fpy_pct AS decimal(6, 3))               AS target_fpy_pct
INTO stg.quality_target
FROM raw.md_quality_targets;

SELECT defect_code, line_id, description, category_id, workstation,
       LEFT(workstation, CHARINDEX(' ', workstation + ' ') - 1) AS workstation_code,
       NULLIF(supplier_name, '') AS supplier_name
INTO stg.defect
FROM raw.md_defect_catalogue;

SELECT category_id, category_name, short_name, TRY_CAST(sort_order AS int) AS sort_order,
       TRY_CAST(scrap_probability AS decimal(4, 2)) AS scrap_probability
INTO stg.category
FROM raw.md_defect_categories;

SELECT shift_code, shift_name, start_time, end_time, TRY_CAST(sort_order AS int) AS sort_order
INTO stg.shift
FROM raw.md_shifts;

SELECT line_type, workstation_code, workstation_name, TRY_CAST(sequence AS int) AS sequence
INTO stg.workstation
FROM raw.md_workstations;

-- Shopfloor layout JSON → one row per line
SELECT l.line_id, l.label, l.hall_row, l.facing, l.floor_x_m, l.floor_z_m, l.marker_x, l.marker_y, l.workstation_count
INTO stg.shopfloor_line
FROM raw.shopfloor_layout r
CROSS APPLY OPENJSON(r.document, '$.lines') WITH (
    line_id           varchar(10)   '$.line_id',
    label             varchar(20)   '$.label',
    hall_row          varchar(10)   '$.row',
    facing            varchar(10)   '$.facing',
    floor_x_m         decimal(6, 2) '$.floor_position_m.x',
    floor_z_m         decimal(6, 2) '$.floor_position_m.z',
    marker_x          decimal(9, 5) '$.marker_image_xy.x',
    marker_y          decimal(9, 5) '$.marker_image_xy.y',
    workstations      nvarchar(max) '$.workstations' AS JSON
) AS l0
CROSS APPLY (SELECT l0.line_id, l0.label, l0.hall_row, l0.facing, l0.floor_x_m, l0.floor_z_m, l0.marker_x, l0.marker_y,
                    (SELECT COUNT(*) FROM OPENJSON(l0.workstations)) AS workstation_count) AS l;
GO

INSERT dq.pipeline_log (step, object_name, row_count)
SELECT '02 staging', t.name, SUM(p.rows)
FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
WHERE t.schema_id = SCHEMA_ID('stg')
GROUP BY t.name;
GO
