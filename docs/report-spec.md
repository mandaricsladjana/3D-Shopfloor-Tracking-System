# Report Spec — SM Analytics Shopfloor Quality (Power BI)

## Report identity
- Report name: SM Analytics · Shopfloor Quality Command Center
- Semantic model: `SM Shopfloor Quality` (new, local TMDL, Import mode from CSV)
- Audience: Plant manager, quality manager, production director (+ quality engineers drilling into one line)
- Primary purpose: Monitor quality status of 10 production lines, drill into one line's defects / scrap / rework / COPQ / corrective actions, compare lines, and read plant-level management insights
- Delivery target: Local PBIP only (opened in Power BI Desktop). No Fabric publishing in this build.

## Semantic model binding
- Entry mode: Local Model (model is authored in this build, inside the same PBIP)
- Model name: SM Shopfloor Quality
- connectionString: byPath `../SM Shopfloor Quality.SemanticModel`

## User decisions and constraints
- Scope: Port of the existing web app (`sm-analytics-shopfloor`) to Power BI, same synthetic dataset (26 weeks, 10 lines, seed-identical numbers).
- Page count: 5 report pages + 1 tooltip page.
- Interactivity: navigation = custom button bar on every page; drillthrough on `Line[Line Code]` from Shopfloor, Comparison and Overview to **Line Quality Dashboard** and **Line Quality Management**; Back buttons on drillthrough pages; report-page tooltip on the shopfloor map; one global date-range slicer synced across pages.
- Design direction: dark charcoal industrial UI, SM Analytics purple accent, status green/yellow/red with icons/labels (never color alone).
- Publishing: none.
- Tooling: Power BI Desktop (Store, 2.160) + `powerbi-report-author` CLI available; Node available for generator; modeling MCP not connected → model authored as TMDL files.
- Model edit permissions: full (new model).
- Accessibility: WCAG AA text contrast on dark background; alt text on every chart; status always paired with label/icon.
- Data caveats: synthetic data; **Power BI cannot render a live Three.js scene natively.** The 3D factory is reproduced as a high-resolution isometric render of the same 3D scene used as the shopfloor background, with a transparent scatter-chart overlay positioned on each line so lines are hoverable (tooltip with live KPIs), status-coloured, and clickable (select → drillthrough). Moving parts/orbiting are not possible in Power BI.

## Narrative
- Core story: Which lines are hurting quality now, why (category, shift, workstation), what it costs (COPQ), and whether corrective actions are under control.
- Audience promise: One glance at the shopfloor shows status; two clicks reach root-cause evidence.
- Key questions answered: Which line is critical? What is the defect rate / FPY vs target? Where do defects originate? What is the COPQ split? Which actions are overdue? Which line needs management attention?

## Design identity
- Tone: Industrial Command Center (dark, high-contrast, dense but calm)
- Signature: isometric 3D factory floor with glowing status markers as the landing hero; Bahnschrift display numerals in every KPI tile

## Page plan
1. **Shopfloor** — landing (Operational Monitor, variant A: dominant floor hero). 3D factory render + status-coloured line markers (hover tooltip, select → "Open line dashboard" drillthrough button), plant KPI tiles, line status table.
2. **Line Quality Dashboard** — drillthrough on Line (Analytical Canvas, variant B). 8 KPI cards with prior-period delta + target; PPM trend vs target; FPY trend vs target; defects by category; scrap vs rework by category; defect rate by shift; defects by workstation; target-vs-actual table.
3. **Line Quality Management** — drillthrough on Line (Operational Monitor, variant B). Open 8D, open CAs, overdue CAs, repeat defects, supplier share, complaints; top recurring issues table; supplier defects bar; corrective-action table; complaints / internal-vs-external table.
4. **Line Comparison** — Comparative Benchmark (variant A). Highlight tiles (best, worst, highest COPQ, highest PPM, needs attention — all DAX-driven); PPM vs target; FPY vs target; COPQ stacked by type; line performance matrix with target ✓/✕ icons.
5. **Management Overview** — Executive Summary (variant A). 8 plant KPIs; **Quality Management Insights** (DAX-generated sentences); plant PPM trend; internal failure cost by category; line status grid; overdue CA escalation list.
6. **Line Tooltip** — tooltip page (320 × 240) used by the shopfloor markers and comparison charts.

## Design system summary
- Theme: dark custom theme from base.json — page `#0A0A0C`, visual surface `#121216`, border `#26262E`, text `#EDEDF0` / secondary `#A3A3AD`.
- Color semantics: Defect rate / primary series `#9887EF` (violet); scrap `#E76624` (orange); rework `#9887EF`; FPY & external `#00A888` (aqua); target reference `#D9D9E0`; status good `#0AAC23`, warning `#FBB315`, critical `#DC3C3D` (palette validated for CVD separation on dark surface).
- Typography: Bahnschrift (titles, KPI values) + Segoe UI (body/labels).
- Layout: FHD 1920×1080, 12×12 grid, margin 32, gutter 24, snap 8.
- Accessibility: alt text per visual; status icons + labels; tabular numerals in tables.

## Model requirements
- Tables (exported deterministically from the web app generator to CSV):
  - `Production` fact — grain line × date × shift: Produced, Defective, Passed, Scrap, Rework, Occurrences, ScrapCost, ReworkCost
  - `DefectDetail` fact — grain line × date × shift × issue: Occurrences, ScrapUnits, ReworkUnits, ScrapCost, ReworkCost
  - `Complaints` fact — complaint id, line, date, issue, customer, qty, cost, supplier-related, 8D id
  - `CorrectiveActions` — id, line, issue, source, action, owner, opened, due, closed (as-of logic, not date-related)
  - `EightD` — id, line, issue, source, opened, due, closed, planned days
  - `Line` dim — code, name, type, product, targets (PPM, FPY, scrap %, rework %, COPQ/unit), map X/Y for the shopfloor overlay
  - `Issue` dim — code, description, category, workstation, supplier
  - `Category`, `Shift` dims; `Date` calculated table (CALENDAR) marked as date table
  - `Insight` disconnected table (rank 1–10) for generated insight rows
- Relationships: facts → Date, Line, Issue/Category, Shift (single direction); CorrectiveActions/EightD → Line and Issue only (as-of date = MAX selected Date).
- New measures (≈60): Produced, Defective Units, Defect Occurrences, Defect Rate PPM, FPY %, Scrap Rate %, Rework Rate %, Scrap/Rework/External Cost, COPQ, COPQ per Unit, Complaints, Customer PPM, DPU, prior-period variants and deltas, line targets (volume-weighted at plant level), Status Level / Status Label / Status Color, Targets Met, Performance Index, Attention Score, Open CAs, Overdue CAs, Open 8D, Repeat Defects (post-closure recurrence ≥ 90 % of pre-CA rate), Supplier Share, Best/Worst/Highest COPQ/Highest PPM/Attention line text, Insight Text / Insight Severity.

## Canonical design contract

```yaml
Design Brief:
  generated_by: powerbi-report-cli
  contract_version: 1
  mode: greenfield
  design_identity:
    tone: "Industrial Command Center — dark charcoal surfaces, violet brand accent, reserved status colors, dense calm KPI grids"
    signature: "Isometric 3D factory render as landing hero with glowing status-coloured line markers; Bahnschrift display numerals on all KPI tiles"
  archetype: Operational Monitor
  navigation_model: buttons
  color_map:
    - measure: Measures[Defect Rate PPM]
      color: "#9887EF"
      tint: "#2A2440"
    - measure: Measures[FPY %]
      color: "#00A888"
      tint: "#0E2E28"
    - measure: Measures[Scrap Cost]
      color: "#E76624"
      tint: "#3A2012"
    - measure: Measures[Rework Cost]
      color: "#9887EF"
      tint: "#2A2440"
    - measure: Measures[External Cost]
      color: "#00A888"
      tint: "#0E2E28"
    - measure: Measures[COPQ]
      color: "#9887EF"
      tint: "#2A2440"
    - measure: Measures[Status Color]
      color: "#0AAC23"
      tint: "#0E2A14"
  pages:
    - name: Shopfloor
      role: landing
      archetype: Operational
      layout_variant: A
      variant_rationale: "The 3D factory floor is the requested main attraction, so it takes the dominant hero region with KPIs and the status list as a right-hand rail."
      navigation:
        - element: button
          action: PageNavigation
          target: Line Comparison
          label: "Line Comparison"
        - element: button
          action: PageNavigation
          target: Management Overview
          label: "Management Overview"
        - element: button
          action: Drillthrough
          target: Line Quality Dashboard
          label: "Open selected line dashboard"
      page_background: "#0A0A0C"
      layout_summary: "Title + nav + date slicer band; 3D floor render with scatter marker overlay on the left 3/4; KPI tiles, line status table and drillthrough button on the right rail."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:      [1,  1,  5,  2]
            nav:         [5,  1,  9,  2]
            filters:     [9,  1, 13,  2]
            floor:       [1,  2, 10, 13]
            side_kpis:   [10, 2, 13,  6]
            status_list: [10, 6, 13, 12]
            action:      [10, 12, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Shopfloor Quality Status — 10 Production Lines"
            purpose: "Name the landing view and its scope."
          - id: nav_buttons
            region: nav
            kind: actionButton
            purpose: "Navigate to Line Comparison and Management Overview."
            slot: 1
            of: 1
          - id: date_slicer
            region: filters
            kind: slicer
            field_bindings: Date[Date]
            slicer_type: between
            insight_basis: "Quality managers compare arbitrary production windows (last 7/30/90 days, custom), matching the web app's date filter."
          - id: floor_render
            region: floor
            kind: image
            purpose: "Isometric 3D render of the factory with all 10 lines, machinery and zones (non-data background)."
          - id: line_markers
            region: floor
            kind: scatterChart
            purpose: "Where is each line on the floor and what is its current quality status? Hover for live KPIs; select to drill through."
            field_bindings: { Details: Line[Line Code], X: Line[Map X], Y: Line[Map Y], Size: Measures[Marker Size] }
            color_strategy: semantic
            insight_basis: "Marker color = Measures[Status Color] (green/yellow/red vs target); tooltip page Line Tooltip shows PPM, FPY, scrap, COPQ, status label."
          - id: kpi_plant_ppm
            region: side_kpis
            kind: cardVisual
            purpose: "What is the plant defect rate vs the volume-weighted target?"
            field_bindings: Measures[Defect Rate PPM]
            color_strategy: measure_match
            comparison_basis: "Measures[Target PPM] and prior period"
            slot: 1
            of: 4
          - id: kpi_plant_fpy
            region: side_kpis
            kind: cardVisual
            purpose: "What is overall plant FPY?"
            field_bindings: Measures[FPY %]
            color_strategy: measure_match
            comparison_basis: "Measures[Target FPY %]"
            slot: 2
            of: 4
          - id: kpi_copq
            region: side_kpis
            kind: cardVisual
            purpose: "What does poor quality cost in the period?"
            field_bindings: Measures[COPQ]
            color_strategy: measure_match
            comparison_basis: "prior period delta"
            slot: 3
            of: 4
          - id: kpi_critical_lines
            region: side_kpis
            kind: cardVisual
            purpose: "How many lines are critical right now?"
            field_bindings: Measures[Critical Lines]
            color_strategy: semantic
            slot: 4
            of: 4
          - id: line_status_table
            region: status_list
            kind: tableEx
            purpose: "Which lines are on target, need attention or are critical?"
            field_bindings: [Line[Line Code], Line[Line Name], Measures[Status Icon], Measures[Defect Rate PPM], Measures[Target PPM], Measures[FPY %]]
            sort_policy: natural_order
            color_strategy: semantic
          - id: drill_button
            region: action
            kind: actionButton
            purpose: "Open the Line Quality Dashboard for the selected line (drillthrough)."
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: floor
            pct_of_content: 75
          balance_rationale: "Variant A deliberately makes the 3D floor the hero (the user's primary requirement); it is a composite treatment (render + live status markers + tooltips), and the 3-column rail keeps KPIs and the status table readable."
    - name: Line Quality Dashboard
      role: drillthrough
      archetype: Analytical
      layout_variant: B
      variant_rationale: "Eight requested KPIs need a full-width strip; six analysis visuals fit a 2-3-2 grid that mirrors the web app's analysis section."
      navigation:
        - element: button
          action: Back
          label: "Back to shopfloor"
        - element: button
          action: Drillthrough
          target: Line Quality Management
          label: "Quality management for this line"
      page_background: "#0A0A0C"
      layout_summary: "Header with dynamic line title, back + QM buttons and date slicer; 8 KPI cards; PPM and FPY trends; category, scrap/rework, shift; workstation and target-vs-actual."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:       [1,  1,  7,  2]
            nav:          [7,  1,  9,  2]
            filters:      [9,  1, 13,  2]
            kpis:         [1,  2, 13,  4]
            trend_ppm:    [1,  4,  7,  7]
            trend_fpy:    [7,  4, 13,  7]
            category:     [1,  7,  5, 10]
            scrap_rework: [5,  7,  9, 10]
            shift:        [9,  7, 13, 10]
            workstation:  [1, 10,  7, 13]
            targets:      [7, 10, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Line Quality Performance — Defects, Yield and Cost of Poor Quality"
            purpose: "Static title; a dynamic subtitle measure names the drilled line and its status."
          - id: line_subtitle
            region: header
            kind: cardVisual
            field_bindings: Measures[Line Title]
            purpose: "Which line and status is this page showing?"
            insight_basis: "Dynamic text: LINE 05 · Welding · Rear subframe · Critical quality issue."
          - id: nav_buttons
            region: nav
            kind: actionButton
            purpose: "Back to shopfloor; drill to Line Quality Management."
          - id: date_slicer
            region: filters
            kind: slicer
            field_bindings: Date[Date]
            slicer_type: between
            insight_basis: "Synced global date range."
          - id: kpi_volume
            region: kpis
            kind: cardVisual
            purpose: "How many units were produced?"
            field_bindings: Measures[Produced]
            comparison_basis: "prior period"
            color_strategy: none
            slot: 1
            of: 8
          - id: kpi_defects
            region: kpis
            kind: cardVisual
            purpose: "How many defective units (and occurrences)?"
            field_bindings: Measures[Defective Units]
            comparison_basis: "prior period"
            color_strategy: none
            slot: 2
            of: 8
          - id: kpi_ppm
            region: kpis
            kind: cardVisual
            purpose: "Defect rate vs target?"
            field_bindings: Measures[Defect Rate PPM]
            comparison_basis: "Measures[Target PPM]"
            color_strategy: measure_match
            slot: 3
            of: 8
          - id: kpi_scrap
            region: kpis
            kind: cardVisual
            purpose: "Scrap rate vs target?"
            field_bindings: Measures[Scrap Rate %]
            comparison_basis: "Measures[Target Scrap %]"
            color_strategy: measure_match
            slot: 4
            of: 8
          - id: kpi_rework
            region: kpis
            kind: cardVisual
            purpose: "Rework rate vs target?"
            field_bindings: Measures[Rework Rate %]
            comparison_basis: "Measures[Target Rework %]"
            color_strategy: measure_match
            slot: 5
            of: 8
          - id: kpi_fpy
            region: kpis
            kind: cardVisual
            purpose: "First pass yield vs target?"
            field_bindings: Measures[FPY %]
            comparison_basis: "Measures[Target FPY %]"
            color_strategy: measure_match
            slot: 6
            of: 8
          - id: kpi_copq
            region: kpis
            kind: cardVisual
            purpose: "Cost of poor quality?"
            field_bindings: Measures[COPQ]
            comparison_basis: "COPQ per unit vs target"
            color_strategy: measure_match
            slot: 7
            of: 8
          - id: kpi_complaints
            region: kpis
            kind: cardVisual
            purpose: "Customer complaints and customer PPM?"
            field_bindings: Measures[Complaints]
            comparison_basis: "prior period"
            color_strategy: none
            slot: 8
            of: 8
          - id: ppm_trend
            region: trend_ppm
            kind: lineChart
            purpose: "How has the defect rate moved against target?"
            field_bindings: { Category: Date[Date], Y: [Measures[Defect Rate PPM], Measures[Target PPM]] }
            color_strategy: measure_match
          - id: fpy_trend
            region: trend_fpy
            kind: lineChart
            purpose: "How has first pass yield moved against target?"
            field_bindings: { Category: Date[Date], Y: [Measures[FPY %], Measures[Target FPY %]] }
            color_strategy: measure_match
          - id: defects_by_category
            region: category
            kind: barChart
            purpose: "Which defect categories dominate?"
            field_bindings: { Category: Category[Category], X: Measures[Defect Occurrences] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: scrap_rework_by_category
            region: scrap_rework
            kind: barChart
            purpose: "How are defective units dispositioned (scrap vs rework) per category?"
            field_bindings: { Category: Category[Category], X: [Measures[Scrap Units], Measures[Rework Units]] }
            sort_policy: value_desc
            color_strategy: unique
          - id: ppm_by_shift
            region: shift
            kind: columnChart
            purpose: "Does any shift carry a higher defect rate?"
            field_bindings: { Category: Shift[Shift], Y: Measures[Defect Rate PPM] }
            sort_policy: category_asc
            color_strategy: measure_match
          - id: defects_by_workstation
            region: workstation
            kind: barChart
            purpose: "Which machine/workstation originates the most defects (Pareto)?"
            field_bindings: { Category: Issue[Workstation], X: Measures[Defect Occurrences] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: target_vs_actual
            region: targets
            kind: tableEx
            purpose: "Which quality targets are met or missed?"
            field_bindings: [TargetMetric[Metric], Measures[Target Actual], Measures[Target Value], Measures[Target Gap], Measures[Target Met Icon]]
            sort_policy: natural_order
            color_strategy: semantic
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: kpis
            pct_of_content: 18
          balance_rationale: "Strip of 8 KPIs plus six evenly sized analysis panels; no region dominates, all charts have >= 3x3 cells."
    - name: Line Quality Management
      role: drillthrough
      archetype: Operational
      layout_variant: B
      variant_rationale: "Action-tracking content (CAs, 8D, repeats) is list-heavy, so tables get the wide left column and charts the right."
      navigation:
        - element: button
          action: Back
          label: "Back"
        - element: button
          action: PageNavigation
          target: Shopfloor
          label: "Shopfloor"
      page_background: "#0A0A0C"
      layout_summary: "Six QMS tiles; top recurring issues table + supplier defects bar; corrective action table + complaints table."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:     [1,  1,  7,  2]
            nav:        [7,  1,  9,  2]
            filters:    [9,  1, 13,  2]
            qm_tiles:   [1,  2, 13,  4]
            top_issues: [1,  4,  8,  9]
            supplier:   [8,  4, 13,  9]
            ca_table:   [1,  9,  8, 13]
            external:   [8,  9, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Corrective Actions, 8D and Repeat Defects — Line Quality Management"
          - id: line_subtitle
            region: header
            kind: cardVisual
            field_bindings: Measures[Line Title]
            purpose: "Which line is shown?"
            insight_basis: "Dynamic line name + status text."
          - id: nav_buttons
            region: nav
            kind: actionButton
            purpose: "Back / Shopfloor."
          - id: date_slicer
            region: filters
            kind: slicer
            field_bindings: Date[Date]
            slicer_type: between
            insight_basis: "As-of date for CA/8D status = end of selected range."
          - id: tile_open_8d
            region: qm_tiles
            kind: cardVisual
            purpose: "How many 8D reports are open?"
            field_bindings: Measures[Open 8D]
            color_strategy: none
            slot: 1
            of: 6
          - id: tile_open_ca
            region: qm_tiles
            kind: cardVisual
            purpose: "How many corrective actions are open?"
            field_bindings: Measures[Open CAs]
            color_strategy: none
            slot: 2
            of: 6
          - id: tile_overdue
            region: qm_tiles
            kind: cardVisual
            purpose: "How many corrective actions are overdue?"
            field_bindings: Measures[Overdue CAs]
            color_strategy: semantic
            slot: 3
            of: 6
          - id: tile_repeats
            region: qm_tiles
            kind: cardVisual
            purpose: "How many defects recurred after CA closure?"
            field_bindings: Measures[Repeat Defects]
            color_strategy: semantic
            slot: 4
            of: 6
          - id: tile_supplier
            region: qm_tiles
            kind: cardVisual
            purpose: "What share of defects is supplier-related?"
            field_bindings: Measures[Supplier Share %]
            color_strategy: none
            slot: 5
            of: 6
          - id: tile_external
            region: qm_tiles
            kind: cardVisual
            purpose: "Internal vs external failures?"
            field_bindings: Measures[Customer PPM]
            color_strategy: none
            slot: 6
            of: 6
          - id: top_issues_table
            region: top_issues
            kind: tableEx
            purpose: "Which issues recur most, where, and are they repeat or supplier issues?"
            field_bindings: [Issue[Description], Issue[Category], Issue[Workstation], Measures[Defect Occurrences], Measures[Occurrence Share %], Measures[Presence %], Measures[Issue Flags]]
            sort_policy: value_desc
            color_strategy: none
          - id: supplier_bar
            region: supplier
            kind: barChart
            purpose: "Which suppliers cause the most defects?"
            field_bindings: { Category: Issue[Supplier], X: Measures[Defect Occurrences] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: ca_table
            region: ca_table
            kind: tableEx
            purpose: "Which corrective actions are open or overdue, who owns them and when are they due?"
            field_bindings: [CorrectiveActions[CA ID], Issue[Description], CorrectiveActions[Action], CorrectiveActions[Owner], CorrectiveActions[Due Date], Measures[CA State]]
            sort_policy: natural_order
            color_strategy: semantic
          - id: complaints_table
            region: external
            kind: tableEx
            purpose: "Which customer complaints (external failures) were received and which 8D tracks them?"
            field_bindings: [Complaints[Complaint ID], Complaints[Date], Complaints[Customer], Complaints[Qty], Complaints[Cost], Complaints[8D ID]]
            sort_policy: natural_order
            color_strategy: none
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: top_issues
            pct_of_content: 27
          balance_rationale: "Two wide tables carry the actionable lists; supplier chart and complaint list sized to their row counts; no empty band."
    - name: Line Comparison
      role: detail
      archetype: Comparative
      layout_variant: A
      variant_rationale: "Ten lines benchmarked against their own targets: highlight tiles first, then two target-comparison charts, then cost and the full performance matrix."
      navigation:
        - element: button
          action: PageNavigation
          target: Shopfloor
          label: "Shopfloor"
        - element: button
          action: PageNavigation
          target: Management Overview
          label: "Management Overview"
      page_background: "#0A0A0C"
      layout_summary: "Five DAX-driven highlight tiles; PPM vs target and FPY vs target columns; COPQ stacked by type; sortable performance matrix with target icons (drillthrough enabled)."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:     [1,  1,  7,  2]
            nav:        [7,  1,  9,  2]
            filters:    [9,  1, 13,  2]
            highlights: [1,  2, 13,  4]
            ppm:        [1,  4,  7,  8]
            fpy:        [7,  4, 13,  8]
            copq:       [1,  8,  6, 13]
            matrix:     [6,  8, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Line Benchmark — Defect Rate, Yield and COPQ Against Each Line's Target"
          - id: nav_buttons
            region: nav
            kind: actionButton
            purpose: "Navigate to Shopfloor / Management Overview."
          - id: date_slicer
            region: filters
            kind: slicer
            field_bindings: Date[Date]
            slicer_type: between
            insight_basis: "Synced global range."
          - id: hl_best
            region: highlights
            kind: cardVisual
            purpose: "Which line performs best against its targets?"
            field_bindings: Measures[Best Line Text]
            insight_basis: "Lowest performance index (mean actual/target of PPM, scrap, rework, COPQ/unit) + targets met."
            slot: 1
            of: 5
          - id: hl_worst
            region: highlights
            kind: cardVisual
            purpose: "Which line performs worst?"
            field_bindings: Measures[Worst Line Text]
            insight_basis: "Highest performance index."
            slot: 2
            of: 5
          - id: hl_copq
            region: highlights
            kind: cardVisual
            purpose: "Which line has the highest COPQ?"
            field_bindings: Measures[Highest COPQ Line Text]
            insight_basis: "Max COPQ and share of plant COPQ."
            slot: 3
            of: 5
          - id: hl_ppm
            region: highlights
            kind: cardVisual
            purpose: "Which line has the highest defect rate?"
            field_bindings: Measures[Highest PPM Line Text]
            insight_basis: "Max PPM vs its target."
            slot: 4
            of: 5
          - id: hl_attention
            region: highlights
            kind: cardVisual
            purpose: "Which line needs immediate management attention?"
            field_bindings: Measures[Attention Line Text]
            insight_basis: "Max attention score (target overrun, deterioration vs prior period, overdue CAs, complaints, repeats)."
            slot: 5
            of: 5
          - id: ppm_vs_target
            region: ppm
            kind: lineClusteredColumnComboChart
            purpose: "How does each line's defect rate compare with its target?"
            field_bindings: { Category: Line[Line Short], ColumnY: Measures[Defect Rate PPM], LineY: Measures[Target PPM] }
            sort_policy: category_asc
            color_strategy: semantic
            comparison_basis: "line target"
          - id: fpy_vs_target
            region: fpy
            kind: lineClusteredColumnComboChart
            purpose: "How does each line's FPY compare with its target?"
            field_bindings: { Category: Line[Line Short], ColumnY: Measures[FPY %], LineY: Measures[Target FPY %] }
            sort_policy: category_asc
            color_strategy: measure_match
            comparison_basis: "line target"
          - id: copq_stacked
            region: copq
            kind: columnChart
            purpose: "How does COPQ (scrap, rework, external) compare across lines?"
            field_bindings: { Category: Line[Line Short], Y: [Measures[Scrap Cost], Measures[Rework Cost], Measures[External Cost]] }
            sort_policy: category_asc
            color_strategy: measure_match
          - id: performance_matrix
            region: matrix
            kind: tableEx
            purpose: "Which targets does each line meet, and how do all KPIs compare?"
            field_bindings: [Line[Line Short], Line[Line Name], Measures[Status Icon], Measures[Defect Rate PPM], Measures[FPY %], Measures[Scrap Rate %], Measures[Rework Rate %], Measures[COPQ], Measures[Targets Met], Measures[Performance Index], Measures[PPM Change %]]
            sort_policy: natural_order
            color_strategy: semantic
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: matrix
            pct_of_content: 27
          balance_rationale: "Highlight strip answers the five management questions first; two equal comparison charts; cost chart and matrix split the lower band so the 10-row matrix stays fully readable."
    - name: Management Overview
      role: detail
      archetype: Executive
      layout_variant: A
      variant_rationale: "Plant KPIs then generated insights as the narrative anchor, supported by trend, cost driver, status grid and escalation list."
      navigation:
        - element: button
          action: PageNavigation
          target: Shopfloor
          label: "Shopfloor"
        - element: button
          action: PageNavigation
          target: Line Comparison
          label: "Line Comparison"
      page_background: "#0A0A0C"
      layout_summary: "8 plant KPI tiles; Quality Management Insights table (left, tall); PPM trend and cost-by-category (right); line status grid and overdue CA list (bottom)."
      layout_contract:
        canvas: { width: 1920, height: 1080, margin: 32, gutter: 24, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header:        [1,  1,  7,  2]
            nav:           [7,  1,  9,  2]
            filters:       [9,  1, 13,  2]
            kpis:          [1,  2, 13,  4]
            insights:      [1,  4,  7, 10]
            trend:         [7,  4, 13,  7]
            category_cost: [7,  7, 13, 10]
            status_grid:   [1, 10,  7, 13]
            overdue:       [7, 10, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Plant Quality at a Glance — Cost, Yield and Where Management Must Act"
          - id: nav_buttons
            region: nav
            kind: actionButton
            purpose: "Navigate to Shopfloor / Line Comparison."
          - id: date_slicer
            region: filters
            kind: slicer
            field_bindings: Date[Date]
            slicer_type: between
            insight_basis: "Synced global range."
          - id: kpi_volume
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Produced]
            purpose: "Total production volume"
            comparison_basis: "prior period"
            color_strategy: none
            slot: 1
            of: 8
          - id: kpi_defects
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Defective Units]
            purpose: "Total plant defects"
            comparison_basis: "prior period"
            color_strategy: none
            slot: 2
            of: 8
          - id: kpi_fpy
            region: kpis
            kind: cardVisual
            field_bindings: Measures[FPY %]
            purpose: "Overall plant FPY"
            comparison_basis: "volume-weighted target"
            color_strategy: measure_match
            slot: 3
            of: 8
          - id: kpi_scrap_cost
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Scrap Cost]
            purpose: "Total scrap cost"
            comparison_basis: "prior period"
            color_strategy: measure_match
            slot: 4
            of: 8
          - id: kpi_rework_cost
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Rework Cost]
            purpose: "Total rework cost"
            comparison_basis: "prior period"
            color_strategy: measure_match
            slot: 5
            of: 8
          - id: kpi_copq
            region: kpis
            kind: cardVisual
            field_bindings: Measures[COPQ]
            purpose: "Total COPQ"
            comparison_basis: "prior period"
            color_strategy: measure_match
            slot: 6
            of: 8
          - id: kpi_open_ca
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Open CAs]
            purpose: "Total open corrective actions"
            comparison_basis: "overdue count"
            color_strategy: none
            slot: 7
            of: 8
          - id: kpi_critical
            region: kpis
            kind: cardVisual
            field_bindings: Measures[Critical Lines]
            purpose: "Number of critical production lines"
            color_strategy: semantic
            slot: 8
            of: 8
          - id: insights_table
            region: insights
            kind: tableEx
            purpose: "What should management know and act on? (QUALITY MANAGEMENT INSIGHTS)"
            field_bindings: [Measures[Insight Severity], Measures[Insight Text]]
            sort_policy: natural_order
            color_strategy: semantic
            insight_basis: "Each row is a DAX-generated sentence (highest scrap-cost share, highest PPM, lowest FPY, largest defect category, lines below FPY target, deterioration/improvement vs prior period, COPQ Pareto, overdue CAs, supplier share, external complaints) — recomputed for every filter."
          - id: plant_ppm_trend
            region: trend
            kind: lineChart
            purpose: "Is the plant defect rate improving against the volume-weighted target?"
            field_bindings: { Category: Date[Week Start], Y: [Measures[Defect Rate PPM], Measures[Target PPM]] }
            color_strategy: measure_match
          - id: cost_by_category
            region: category_cost
            kind: barChart
            purpose: "Which defect categories cost the most (scrap + rework)?"
            field_bindings: { Category: Category[Category], X: [Measures[Scrap Cost], Measures[Rework Cost]] }
            sort_policy: value_desc
            color_strategy: measure_match
          - id: status_grid
            region: status_grid
            kind: tableEx
            purpose: "What is every line's status, PPM and FPY right now?"
            field_bindings: [Line[Line Short], Line[Line Name], Measures[Status Icon], Measures[Status Label], Measures[Defect Rate PPM], Measures[FPY %], Measures[COPQ]]
            sort_policy: natural_order
            color_strategy: semantic
          - id: overdue_list
            region: overdue
            kind: tableEx
            purpose: "Which corrective actions are overdue (escalation list)?"
            field_bindings: [CorrectiveActions[CA ID], CorrectiveActions[Line ID], Issue[Description], CorrectiveActions[Owner], Measures[Days Overdue]]
            sort_policy: value_desc
            color_strategy: semantic
        space_audit:
          content_cell_count: 132
          placed_cell_count: 132
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: insights
            pct_of_content: 27
          balance_rationale: "Insights are the page's narrative anchor and get the tallest region; trend and cost charts stack beside it; status grid and escalation list close the page."
    - name: Line Tooltip
      role: tooltip
      archetype: Operational
      layout_variant: A
      variant_rationale: "Compact hover card reproducing the web app's floating line card."
      navigation: []
      page_background: "#121216"
      layout_summary: "Line name/status header, 2x2 KPI tiles."
      layout_contract:
        canvas: { width: 320, height: 240, margin: 8, gutter: 8, snap: 8 }
        grid:
          columns: 12
          rows: 12
          regions:
            header: [1, 1, 13, 4]
            tiles:  [1, 4, 13, 13]
        placements:
          - id: page_title
            region: header
            kind: textbox
            text: "Line quality status"
          - id: tooltip_line_title
            region: header
            kind: cardVisual
            field_bindings: Measures[Line Title]
            purpose: "Which line, and its status label?"
            insight_basis: "Dynamic line code, name and status label."
          - id: tt_ppm
            region: tiles
            kind: cardVisual
            field_bindings: Measures[Defect Rate PPM]
            purpose: "Defect rate vs target"
            comparison_basis: "Measures[Target PPM]"
            color_strategy: measure_match
            slot: 1
            of: 4
          - id: tt_fpy
            region: tiles
            kind: cardVisual
            field_bindings: Measures[FPY %]
            purpose: "FPY"
            color_strategy: measure_match
            slot: 2
            of: 4
          - id: tt_scrap
            region: tiles
            kind: cardVisual
            field_bindings: Measures[Scrap Rate %]
            purpose: "Scrap rate vs target"
            color_strategy: measure_match
            slot: 3
            of: 4
          - id: tt_copq
            region: tiles
            kind: cardVisual
            field_bindings: Measures[COPQ]
            purpose: "COPQ"
            color_strategy: measure_match
            slot: 4
            of: 4
        space_audit:
          content_cell_count: 108
          placed_cell_count: 108
          empty_cell_pct: 0
          unplaced_regions: []
          largest_region:
            name: tiles
            pct_of_content: 100
          balance_rationale: "Tooltip canvas is a single 2x2 KPI block under its header."
  interaction_pattern:
    drill_targets: [Line Quality Dashboard, Line Quality Management]
    cross_filter_rules: "Shopfloor markers -> Filter status table; comparison charts -> Highlight matrix; tables -> Filter on same page; date slicer synced across all report pages"
  accessibility:
    alt_text_strategy: "headline+trend for trend charts; comparison framing for benchmark charts; chart+structure for tables"
    contrast_notes: "All text #EDEDF0 / #A3A3AD on #121216 (>= 7:1 / 5.6:1). Warning yellow used only with icons/labels; never yellow text on light fills."
  theme:
    base: "references/design/assets/base.json adapted to dark Industrial Command Center tone"
    user_overrides: "SM Analytics purple accent (#8B5CF6 UI, #9887EF data); status colors reserved for status only"
```

## Implementation notes
- Model changes: export generator output to CSV (`data/*.csv`), author TMDL model (tables, relationships, Date table, ~60 measures, TargetMetric + Insight helper tables), refresh in Desktop, validate key measures against the web app's verified numbers (e.g. 30D plant PPM 11,276; L05 19,625 PPM).
- PBIR/report authoring: generate pages with `powerbi-report-author`; custom dark theme JSON; button navigation; drillthrough on `Line[Line Code]`; tooltip page; synced date slicer; 3D render PNG embedded as image resource, scatter overlay calibrated from the 3D camera projection (`Line[Map X/Y]`).
- Validation: CLI validate after each page batch; open/reload in Power BI Desktop; screenshot every page and fix overlap/contrast/binding issues.
- Publishing boundary: none (local PBIP only).
- Risks: Repeat-defect and as-of CA logic are heavier in DAX than in JS (may be simplified if Desktop performance suffers); the 3D floor is a static render (no animation/orbit); scatter-overlay alignment depends on matching image and visual aspect ratios.
