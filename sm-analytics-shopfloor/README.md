# SM Analytics · Shopfloor Quality Command Center

An interactive 3D manufacturing shopfloor and quality management dashboard for a synthetic automotive plant with 10 production lines. You can hover any line to see its live quality status, click it to open a full quality engineering dashboard, and switch to plant-wide comparison and management views.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm run test:data  # dataset and KPI consistency checks
```

## Experience

1. **Shopfloor** shows an isometric 3D factory (React Three Fiber) with 10 lines. Each line has typed machinery: robots, CNC centres, presses, weld cells, a paint booth, test booths, ADAS targets and a palletiser. There are also moving products, inspection gates, andon towers and status strips. Hovering a line highlights it and shows a floating card with status, PPM, FPY, scrap rate and COPQ. The plant status panel and line status board are 2D alternatives to the 3D picking.
2. **Line dashboard** opens when you click a line. The camera flies to that line, which stays highlighted in a 40 % scene pane. The dashboard has 8 KPI cards with deltas against the prior period, defect-rate and FPY trends (daily or weekly), and defects by category, shift and workstation. It also covers the scrap and rework split, target versus actual, corrective actions, 8D reports, repeat defects, supplier defects, and internal versus external failures. To leave, use **BACK TO SHOPFLOOR** or press `Esc`.
3. **Line Comparison** shows the best and worst lines, the line with the highest COPQ, the line with the highest defect rate, and the line needing immediate attention. It also has PPM and FPY charts against target, COPQ composition, a target-achievement matrix, a sortable table and generated insights.
4. **Management Overview** shows plant KPIs and dynamically generated **Quality Management Insights**. It also covers plant trends, cost by defect category, and quality-management stats with overdue and repeat-defect lists.

The date filter applies everywhere: 7D, 30D, 90D, 180D or a custom range. All KPIs, statuses, charts and insights are recalculated from the raw records.

## Data model and formulas (`src/data/`)

| File | Purpose |
|---|---|
| `config.js` | Lines, shifts, 8 automotive defect categories, workstations, the issue catalogue (with supplier attribution) and targets |
| `generateData.js` | Deterministic, seeded generator for 26 weeks of production records (line × date × shift), complaints, corrective actions and 8D reports |
| `metrics.js` | The KPI engine. Every number in the UI comes from here |
| `insights.js` | Line comparison, performance and attention scores, and rule-based insight sentences |

Unit accounting per record: `defective = scrap + rework`, `passed = produced − defective`, `occurrences ≥ defective` (a unit can carry secondary defects).

- Defect rate (PPM) = defective units ÷ produced × 1,000,000
- FPY % = units passing first inspection ÷ units inspected × 100
- Scrap rate % = scrapped ÷ produced × 100 · Rework rate % = reworked ÷ produced × 100
- COPQ = scrap cost + rework cost + external failure cost (complaints)
- Customer PPM = complained parts ÷ produced × 1,000,000 · DPU = occurrences ÷ produced
- Status: green ≤ target · yellow ≤ 125 % of target · red > 125 % (worst of PPM and scrap rate)
- Repeat defect = an issue that recurs at ≥ 90 % of its pre-action rate after its corrective action was closed (a failed effectiveness check)

Corrective actions affect the generated defect rates: effective actions lower the issue's rate and ineffective ones do not. Repeat defects are found from the data, not from a flag.

## Architecture

```
src/
  App.jsx                         views, navigation, global date filter
  components/
    scene/FactoryScene.jsx        Canvas, lights, camera rig, projected DOM labels and hover card
    scene/ProductionLine.jsx      one interactive line (zone, conveyor, equipment, andon, hit volume)
    scene/machines.jsx            reusable low-poly industrial equipment
    scene/FactoryBuilding.jsx     hall, walls, columns, aisle, AGVs
    LineInformationCard.jsx       hover card and status pill
    dashboard/LineDashboard.jsx   composes the line view
    dashboard/QualityKPICards.jsx
    dashboard/DefectAnalysis.jsx  trend, category, shift, workstation, scrap/rework and target charts
    dashboard/QualityManagementPanel.jsx
    ProductionComparison.jsx
    ManagementOverview.jsx
    ManagementInsights.jsx
```

Stack: React 19, Vite, Tailwind CSS v4, Three.js with React Three Fiber and drei, Recharts and Lucide icons.
