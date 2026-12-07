# Data dictionary

## 1 · Source extracts (`01_source_extracts`)

### mes_production_shift_report.csv — MES (`;`-separated)
| Column | Type | Description |
|---|---|---|
| record_id | int | MES record id (unique per transmission) |
| plant_code | text | plant, always `PN01` |
| line_code | text | MES line code `LINE-01` … `LINE-10` |
| production_date | text `DD.MM.YYYY` | production day the shift started |
| shift_code | text | `A` 06–14 · `B` 14–22 · `C` 22–06 (casing/whitespace not guaranteed) |
| units_produced | int | units completed in the shift |
| units_nok | int | units with at least one defect (= scrap + rework) |
| units_scrap | int | NOK units scrapped |
| units_rework | int | NOK units reworked |
| export_batch_ts | timestamp | MES export batch; a later batch re-sends the same shift |

### qms_defect_events.csv — QMS
| Column | Type | Description |
|---|---|---|
| event_id | text | defect event id `QE0000001` |
| detected_at | timestamp | detection time (night shift may fall on the next calendar day) |
| shift_code | text | shift of the detection |
| line_code | text | line id `L01` … `L10`; `TEST` = training line (exclude) |
| workstation_code | text | `OP10` … `OP50` |
| defect_code | text | defect catalogue code `L05-03` |
| defect_role | text | `PRIMARY` = the defect that decides the unit's disposition; `SECONDARY` = additional defect on the same unit |
| disposition | text | `SCRAP` / `REWORK` for primary defects, empty for secondary (casing varies) |
| inspector_id | text | inspector badge |

### crm_customer_complaints.csv — CRM
complaint_no · received_on · customer_name · responsible_line · defect_code · qty_affected · claim_cost_eur (sorting, replacement, logistics) · supplier_related (Y/N) · linked_8d

### capa_corrective_actions.csv — CAPA
ca_id · line_id · defect_code · trigger_source (`Internal defect` / `Process audit` / `Customer complaint`) · action_description · owner_department · opened_on · due_on · closed_on (empty = open) · linked_8d

### capa_8d_reports.csv — CAPA
report_id · line_id · defect_code · trigger_source · opened_on · due_on · closed_on · planned_duration_days · complaint_no

### Master data
| File | Columns |
|---|---|
| md_production_lines.csv | line_id, line_no, line_code (floor marking), area, line_type, product, hall_row (North/South), hall_slot, floor_x_m, floor_z_m, marker_map_x/y (0–1 position on the shopfloor image, origin bottom-left), planned_units_per_shift, scrap_unit_cost_eur, rework_unit_cost_eur |
| md_quality_targets.csv | line_id, valid_from, valid_to, target_ppm, target_scrap_pct, target_rework_pct, target_copq_per_unit_eur, target_fpy_pct |
| md_defect_catalogue.csv | defect_code, line_id, description, category_id, workstation, supplier_name (supplier-caused defects only) |
| md_defect_categories.csv | category_id, category_name, short_name, sort_order, scrap_probability |
| md_shifts.csv | shift_code, shift_name, start_time, end_time, sort_order |
| md_workstations.csv | line_type, workstation_code, workstation_name, sequence |
| shopfloor_layout.json | hall bounds (m), render camera, per line: floor position, facing, workstations, marker position on the image |

## 2 · Warehouse (`dw` schema)

| Table | Grain | Key measures / attributes |
|---|---|---|
| dim_date | day | week_start (Mon), iso_week, month_start, month_label, is_production_day |
| dim_line | line | codes, area, product, hall position, map_x/y, unit costs, current targets, target_fpy_pct |
| dim_shift | shift | name, hours |
| dim_category | category | name, short name, order |
| dim_defect | defect code | line, description, category, workstation (+code), supplier |
| fact_production_shift | line × day × shift | units_produced, units_defective, units_passed, units_scrap, units_rework, defect_occurrences, scrap_cost_eur, rework_cost_eur |
| fact_defect_shift | defect × day × shift | occurrences, scrap_units, rework_units, scrap_cost_eur, rework_cost_eur |
| fact_complaint | complaint | qty_affected, claim_cost_eur, supplier_related, linked_8d |
| fact_corrective_action | action | dates, owner, linked_8d, **pre_occurrences / pre_produced** (42-day baseline before the action, for the repeat-defect check) |
| fact_8d | 8D report | dates, planned_duration_days, complaint_no |

## 3 · Model-ready tables (`rpt` views → `03_model_ready/*.csv` → Power BI)

| Table | Columns |
|---|---|
| Line | LineID, LineNo, LineCode, LineShort, LineName, LineLabel, LineType, Product, ScrapUnitCost, ReworkUnitCost, TargetPPM, TargetScrapPct, TargetReworkPct, TargetCOPQPerUnit, TargetFPYPct, MapX, MapY |
| Issue | IssueCode, LineID, Description, CategoryID, Workstation, WorkstationCode, Supplier |
| Category | CategoryID, Category, CategoryShort, SortOrder |
| Shift | ShiftID, Shift, Hours, SortOrder |
| Production | LineID, Date, ShiftID, Produced, Defective, Passed, Scrap, Rework, Occurrences, ScrapCost, ReworkCost |
| DefectDetail | Date, ShiftID, IssueCode, Occurrences, ScrapUnits, ReworkUnits, ScrapCost, ReworkCost |
| Complaints | ComplaintID, LineID, Date, IssueCode, Customer, Qty, Cost, SupplierRelated, EightDID |
| CorrectiveActions | CAID, LineID, IssueCode, Source, Action, Owner, Opened, Due, Closed, EightDID, PreOccurrences, PreProduced |
| EightD | EightDID, LineID, IssueCode, Source, Opened, Due, Closed, PlannedDays, ComplaintID |

In the Power BI model, Date is a calculated calendar (06 Jun – 04 Dec 2026), and all KPIs are DAX
measures in the hidden `_Measures` table. Relationships: Production → Line, Date, Shift ·
DefectDetail → Issue, Date, Shift · Issue → Line, Category · Complaints → Issue, Date ·
CorrectiveActions → Issue · EightD → Issue.
