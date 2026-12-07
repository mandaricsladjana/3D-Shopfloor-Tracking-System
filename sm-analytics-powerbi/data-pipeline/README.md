# SM Analytics · Shopfloor Quality — Data Pipeline

End-to-end data preparation behind the **SM Shopfloor Quality** Power BI report:
from source-system extracts, through a layered SQL Server warehouse with data-quality
gates, to the model-ready tables the Power BI semantic model loads.

> All data is **synthetic** (seeded generator, plant "Plant North · Vehicle & Components",
> 10 production lines, 26 weeks: 06 Jun – 04 Dec 2026). It is realistic in shape and
> volume but describes no real company.

```mermaid
flowchart LR
  subgraph S[01 · Source extracts]
    MES[MES shift report<br/>4,470 rows]
    QMS[QMS defect events<br/>51,956 rows]
    CRM[CRM complaints]
    CAPA[CAPA actions + 8D]
    MD[Master data<br/>lines · targets · catalogue]
    LAY[Shopfloor layout JSON]
  end
  subgraph SQL[02 · SQL Server]
    RAW[(raw)] --> STG[(stg)] --> DW[(dw<br/>star schema)] --> RPT[(rpt<br/>semantic views)]
    STG -.-> DQ{{dq<br/>quality gate}}
    DW -.-> DQ
  end
  S --> RAW
  RPT --> CSV[03 · Model-ready CSV]
  CSV --> PBI[Power BI<br/>semantic model + report]
  RPT -. optional direct query .-> PBI
```

## Folder map

| Folder | Content |
|---|---|
| `01_source_extracts/` | Raw files as delivered by each source system (incl. data-quality defects on purpose) |
| `02_sql/` | T-SQL scripts, one per layer, run in numeric order |
| `03_model_ready/` | Output of the `rpt` views — exactly the tables the Power BI model loads |
| `04_validation/` | Data-quality results, KPI checks, SQL-vs-Power-BI reconciliation, reference KPI values |
| `docs/data_dictionary.md` | Every source file and model table, column by column |
| `run_pipeline.ps1` | One-click runner: load → transform → test → export → reconcile |

## Source systems (01_source_extracts)

| File | System | Grain | Notes |
|---|---|---|---|
| `mes_production_shift_report.csv` | MES | line × day × shift | `;`-separated, `DD.MM.YYYY` dates, line codes `LINE-01` |
| `qms_defect_events.csv` | QMS | one detected defect | PRIMARY defect decides scrap/rework; SECONDARY = extra defect on same unit |
| `crm_customer_complaints.csv` | CRM | complaint | external failures with claim cost and linked 8D |
| `capa_corrective_actions.csv` | CAPA | corrective action | internal, audit and complaint-driven actions |
| `capa_8d_reports.csv` | CAPA | 8D report | problem-solving reports, planned duration |
| `md_production_lines.csv` | Master data | line | area, product, hall position, unit costs, image marker position |
| `md_quality_targets.csv` | Master data | line × validity | PPM, scrap %, rework %, COPQ/unit, FPY targets |
| `md_defect_catalogue.csv` | Master data | defect code | 87 defect types per line, category, workstation, supplier |
| `md_defect_categories.csv`, `md_shifts.csv`, `md_workstations.csv` | Master data | — | lookups |
| `shopfloor_layout.json` | Digital-twin metadata | hall / line | hall size, line placement, camera, marker position on `shopfloor-3d.png` |
| `shopfloor-3d.png` | 3D render | — | isometric hall render used as the Power BI shopfloor background |

## SQL layers (02_sql)

| Script | Layer | What it does |
|---|---|---|
| `00_setup.sql` | — | database (UTF-8 collation), schemas `raw · stg · dw · dq · rpt`, run log |
| `01_raw_load.sql` | **raw** | `BULK INSERT` every CSV as text; `OPENROWSET` + JSON for the layout |
| `02_staging.sql` | **stg** | typing, cleaning, de-duplication, code harmonisation (rules R1–R8) |
| `03_warehouse.sql` | **dw** | star schema: 5 dimensions, 5 facts; cost logic; corrective-action baseline |
| `04_data_quality.sql` | **dq** | 18 checks: typing, business rules, referential integrity, MES↔QMS reconciliation, control totals |
| `05_semantic_views.sql` | **rpt** | one view per Power BI table, same column names and grain |
| `06_kpi_layer.sql` | **rpt** | `rpt.fn_line_kpis(@from, @to)` — PPM, FPY, scrap, rework, COPQ, status — checked against the app |

### Cleaning rules applied in staging

| Rule | Problem in the source | Fix | Rows affected |
|---|---|---|---|
| R1 | MES line code `LINE-01`, QMS `L01` | conform to `L01` | all MES rows |
| R2 | MES dates `06.06.2026` | `CONVERT(date, …, 104)` | all MES rows |
| R3 | shift code `" a "` | `UPPER(TRIM())` | 118 |
| R4 | MES batch re-transmitted | keep latest export per line/day/shift | 50 removed |
| R5 | disposition `Scrap` / `scrap` | upper-case, blank → NULL | 3,275 |
| R6 | training-line events (`TEST`) | excluded | 6 removed |
| R7 | night shift C runs past midnight | event re-dated to the production day the shift started | 12,234 |
| R8 | empty strings, text numbers | `NULLIF`, `TRY_CAST` | — |

### Star schema (dw)

```mermaid
erDiagram
  dim_line ||--o{ fact_production_shift : line_id
  dim_shift ||--o{ fact_production_shift : shift_code
  dim_date ||--o{ fact_production_shift : production_date
  dim_defect ||--o{ fact_defect_shift : defect_code
  dim_date ||--o{ fact_defect_shift : production_date
  dim_category ||--o{ dim_defect : category_id
  dim_line ||--o{ dim_defect : line_id
  dim_defect ||--o{ fact_complaint : defect_code
  dim_defect ||--o{ fact_corrective_action : defect_code
  dim_defect ||--o{ fact_8d : defect_code
```

## Quality gate results (latest run)

* **18 / 18 checks PASS** — including the cross-system check that every NOK unit in MES has
  exactly one primary defect event in QMS with the same scrap/rework disposition, shift by shift.
* Control totals: 3,791,402 units produced · 51,950 defect occurrences · €1,176,815 scrap cost.
* **11 / 11 KPI checks PASS** — SQL PPM and status per line, plus plant production, defects and COPQ for the last 30 days,
  equal the values from the web application's KPI engine (`04_validation/reference-values.json`).
* **9 / 9 tables IDENTICAL** — the `rpt` export matches the CSVs the Power BI model loads, row for row.

Full results: `04_validation/dq_check_results.csv`, `04_validation/reconciliation_sql_vs_powerbi.csv`.

## KPI definitions (same in SQL, DAX and the web app)

| KPI | Formula |
|---|---|
| Defect rate (PPM) | defective units ÷ produced × 1,000,000 |
| First pass yield | passed units ÷ produced |
| Scrap rate / Rework rate | scrap (rework) units ÷ produced |
| COPQ | scrap cost + rework cost + customer complaint cost |
| Customer PPM | complaint quantity ÷ produced × 1,000,000 |
| Line status | worst of PPM ÷ target and scrap % ÷ target: ≤ 1 green · ≤ 1.25 yellow · else red |
| Repeat defect | issue recurs after its corrective action closed (≥ 8 occurrences and ≥ 90 % of the pre-action rate) |

## Run it

Requirements: SQL Server 2022 or later (Express is enough) and `sqlcmd`.

```powershell
.\run_pipeline.ps1                                   # .\SQLEXPRESS, Windows authentication
.\run_pipeline.ps1 -Server "localhost" -Database "SMShopfloorQuality_Demo"
```

The runner copies the extracts to `C:\Users\Public\SMShopfloorQuality\source` (readable by
the SQL Server service for `BULK INSERT`), runs the scripts, stops if any check fails,
exports `03_model_ready`, and reconciles it against `..\data`.

**Point Power BI at the pipeline output:** in Power BI Desktop, *Transform data → Edit parameters →
DataFolder* = the full path of `03_model_ready\` (with trailing backslash), then *Refresh*.
To query SQL directly instead, replace each table's `Csv.Document` source with
`Sql.Database(".\SQLEXPRESS", "SMShopfloorQuality_Demo"){[Schema="rpt", Item="<Table>"]}[Data]`.
