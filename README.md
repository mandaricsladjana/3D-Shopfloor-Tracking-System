# 3D Shopfloor Tracking System

A complete shopfloor **quality analytics** project for a synthetic automotive plant ("Plant North · Vehicle &
Components", 10 production lines, 26 weeks of data). It goes all the way from raw source-system extracts,
through a SQL Server data-preparation layer, to two front ends that show the same live, rotatable
**3D factory**:

- an interactive **web app** (React + Three.js), and
- a **Power BI report** (PBIP) with a custom 3D visual, a semantic model and five report pages.

![3D shopfloor](sm-analytics-powerbi/assets/shopfloor-3d.png)

> All data is **synthetic** (seeded generator). It looks realistic but describes no real company.

## What's inside

| Folder | What it is |
|---|---|
| [`sm-analytics-shopfloor/`](sm-analytics-shopfloor) | Web app: 3D shopfloor (React Three Fiber), line dashboards, line comparison, management overview, KPI engine and data generator |
| [`sm-analytics-powerbi/`](sm-analytics-powerbi) | Power BI project (`SM Shopfloor Quality.pbip`): semantic model (TMDL), report (PBIR), generators in `tools/` |
| [`sm-analytics-powerbi/visual-shopfloor3d/`](sm-analytics-powerbi/visual-shopfloor3d) | Power BI custom visual that runs the web app's 3D scene inside the report |
| [`sm-analytics-powerbi/data-pipeline/`](sm-analytics-powerbi/data-pipeline) | Data preparation: source extracts → SQL Server (raw · stg · dw · dq · rpt) → model-ready CSV, with data-quality gates |
| [`docs/report-spec.md`](docs/report-spec.md) | Design spec of the Power BI report |

```mermaid
flowchart LR
  SRC[Source extracts<br/>MES · QMS · CRM · CAPA · master data] --> SQL[(SQL Server<br/>raw → stg → dw → rpt)]
  SQL --> DQ{{18 data-quality checks}}
  SQL --> CSV[Model-ready CSV]
  CSV --> PBI[Power BI semantic model<br/>118 DAX measures]
  PBI --> REP[Power BI report<br/>+ 3D custom visual]
  GEN[Seeded data generator] --> WEB[Web app<br/>KPI engine + 3D scene]
  WEB -. same 3D scene .-> REP
```

## Highlights

- **Live 3D shopfloor in Power BI.** You can drag to rotate, scroll or use + / − to zoom, and reset the view. Each line is coloured by its quality status from the model. Hovering a line shows a card with PPM, first pass yield, scrap rate, COPQ (cost of poor quality) and complaints. Clicking a line focuses it and cross-filters the page, and right-clicking lets you drill through to the line dashboards.
- **One KPI definition everywhere.** PPM, FPY, scrap and rework rates, COPQ, line status and repeat defects are calculated the same way in the web app (JavaScript), in SQL (`rpt.fn_line_kpis`) and in DAX. They are checked against each other: 11 of 11 KPI checks match, and 9 of 9 tables are identical.
- **Data-quality gate.** The pipeline cleans the raw data with eight rules (R1–R8): code harmonisation, date parsing, de-duplication of re-sent MES batches, re-dating the night shift, and excluding test lines. It then runs 18 checks before anything is exported.

## Run it

**Web app**

```powershell
cd sm-analytics-shopfloor
npm install
npm run dev
```

**Power BI**

1. Open `sm-analytics-powerbi\SM Shopfloor Quality.pbip` in Power BI Desktop.
2. *Transform data → Edit parameters → DataFolder* = the full path of `sm-analytics-powerbi\data\` on your machine (with the trailing `\`), then **Refresh**.
   Or regenerate the model, which writes the path for you: `node sm-analytics-powerbi\tools\build-model.mjs`.

**SQL data pipeline** (SQL Server 2022+ / Express and `sqlcmd`)

```powershell
cd sm-analytics-powerbi\data-pipeline
.\run_pipeline.ps1
```

**Rebuild the 3D Power BI visual** (see its [README](sm-analytics-powerbi/visual-shopfloor3d/README.md))

```powershell
cd sm-analytics-powerbi\visual-shopfloor3d
npm install
npm run build:scene
npm run package
node ..\tools\build-report.mjs
```

## Tech

React 19 · Three.js / React Three Fiber · Vite · Tailwind CSS · Power BI (PBIP: TMDL + PBIR) · DAX · Power BI custom
visuals API (TypeScript) · T-SQL on SQL Server · PowerShell · Node.js generators.
