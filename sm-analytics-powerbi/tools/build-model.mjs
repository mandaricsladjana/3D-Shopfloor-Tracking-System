// Generates the TMDL semantic model "SM Shopfloor Quality" (Import from ../data/*.csv).
//   node tools/build-model.mjs
// Lineage tags are derived deterministically from object names so re-runs produce stable diffs.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MODEL = path.join(root, 'SM Shopfloor Quality.SemanticModel')
const DEF = path.join(MODEL, 'definition')
const DATA_FOLDER = path.join(root, 'data') + path.sep

const tag = (s) => {
  const h = crypto.createHash('md5').update('smq:' + s).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}
const q = (n) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`)
const T = '\t'
const indent = (text, n) => text.split('\n').map((l) => T.repeat(n) + l).join('\n')

// ---------------------------------------------------------------------------
// Imported tables: [name, csv, columns[[name, source, type, opts]]]
// type: string | int64 | double | dateTime | decimal
// ---------------------------------------------------------------------------
const H = { hidden: true }
const tables = [
  ['Line', 'Line.csv', [
    ['LineID', 'LineID', 'string', H],
    ['Line No', 'LineNo', 'int64', { summarize: 'none' }],
    ['Line Code', 'LineCode', 'string', { sortBy: 'Line No' }],
    ['Line Short', 'LineShort', 'string', { sortBy: 'Line No' }],
    ['Line Name', 'LineName', 'string'],
    ['Line Label', 'LineLabel', 'string', { sortBy: 'Line No' }],
    ['Line Type', 'LineType', 'string', H],
    ['Product', 'Product', 'string'],
    ['Scrap Unit Cost', 'ScrapUnitCost', 'double', { hidden: true, summarize: 'none' }],
    ['Rework Unit Cost', 'ReworkUnitCost', 'double', { hidden: true, summarize: 'none' }],
    ['Target PPM Value', 'TargetPPM', 'double', { hidden: true, summarize: 'none' }],
    ['Target Scrap Pct Value', 'TargetScrapPct', 'double', { hidden: true, summarize: 'none' }],
    ['Target Rework Pct Value', 'TargetReworkPct', 'double', { hidden: true, summarize: 'none' }],
    ['Target COPQ Per Unit Value', 'TargetCOPQPerUnit', 'double', { hidden: true, summarize: 'none' }],
    ['Target FPY Pct Value', 'TargetFPYPct', 'double', { hidden: true, summarize: 'none' }],
    ['Map X', 'MapX', 'double', { summarize: 'sum', format: '0.00000' }],
    ['Map Y', 'MapY', 'double', { summarize: 'sum', format: '0.00000' }],
  ], [
    ['Line Insight Name', `"Line " & FORMAT(Line[Line No], "00") & " (" & Line[Line Name] & ")"`, 'string', H],
  ]],
  ['Issue', 'Issue.csv', [
    ['Issue Code', 'IssueCode', 'string'],
    ['LineID', 'LineID', 'string', H],
    ['Description', 'Description', 'string'],
    ['CategoryID', 'CategoryID', 'string', H],
    ['Workstation', 'Workstation', 'string'],
    ['Workstation Code', 'WorkstationCode', 'string'],
    ['Supplier', 'Supplier', 'string'],
  ]],
  ['Category', 'Category.csv', [
    ['CategoryID', 'CategoryID', 'string', H],
    ['Category', 'Category', 'string', { sortBy: 'Sort Order' }],
    ['Category Short', 'CategoryShort', 'string', { sortBy: 'Sort Order' }],
    ['Sort Order', 'SortOrder', 'int64', { hidden: true, summarize: 'none' }],
  ]],
  ['Shift', 'Shift.csv', [
    ['ShiftID', 'ShiftID', 'string', H],
    ['Shift', 'Shift', 'string', { sortBy: 'Sort Order' }],
    ['Hours', 'Hours', 'string'],
    ['Sort Order', 'SortOrder', 'int64', { hidden: true, summarize: 'none' }],
  ]],
  ['Production', 'Production.csv', [
    ['LineID', 'LineID', 'string', H],
    ['Date', 'Date', 'dateTime', H],
    ['ShiftID', 'ShiftID', 'string', H],
    ['Produced', 'Produced', 'int64', H],
    ['Defective', 'Defective', 'int64', H],
    ['Passed', 'Passed', 'int64', H],
    ['Scrap', 'Scrap', 'int64', H],
    ['Rework', 'Rework', 'int64', H],
    ['Occurrences', 'Occurrences', 'int64', H],
    ['ScrapCost', 'ScrapCost', 'double', H],
    ['ReworkCost', 'ReworkCost', 'double', H],
  ]],
  ['DefectDetail', 'DefectDetail.csv', [
    ['Date', 'Date', 'dateTime', H],
    ['ShiftID', 'ShiftID', 'string', H],
    ['IssueCode', 'IssueCode', 'string', H],
    ['Occurrences', 'Occurrences', 'int64', H],
    ['ScrapUnits', 'ScrapUnits', 'int64', H],
    ['ReworkUnits', 'ReworkUnits', 'int64', H],
    ['ScrapCost', 'ScrapCost', 'double', H],
    ['ReworkCost', 'ReworkCost', 'double', H],
  ]],
  ['Complaints', 'Complaints.csv', [
    ['Complaint ID', 'ComplaintID', 'string'],
    ['Line ID', 'LineID', 'string'],
    ['Date', 'Date', 'dateTime', { format: 'dd mmm yyyy' }],
    ['IssueCode', 'IssueCode', 'string', H],
    ['Customer', 'Customer', 'string'],
    ['Qty', 'Qty', 'int64', { summarize: 'sum', format: '#,0' }],
    ['Cost', 'Cost', 'double', { summarize: 'sum', format: '€#,0' }],
    ['Supplier Related', 'SupplierRelated', 'string'],
    ['8D ID', 'EightDID', 'string'],
  ]],
  ['CorrectiveActions', 'CorrectiveActions.csv', [
    ['CA ID', 'CAID', 'string'],
    ['Line ID', 'LineID', 'string'],
    ['IssueCode', 'IssueCode', 'string', H],
    ['Source', 'Source', 'string'],
    ['Action', 'Action', 'string'],
    ['Owner', 'Owner', 'string'],
    ['Opened', 'Opened', 'dateTime', { format: 'dd mmm yyyy' }],
    ['Due Date', 'Due', 'dateTime', { format: 'dd mmm yyyy' }],
    ['Closed', 'Closed', 'dateTime', { format: 'dd mmm yyyy' }],
    ['8D ID', 'EightDID', 'string'],
    ['PreOccurrences', 'PreOccurrences', 'int64', H],
    ['PreProduced', 'PreProduced', 'int64', H],
  ]],
  ['EightD', 'EightD.csv', [
    ['8D ID', 'EightDID', 'string'],
    ['Line ID', 'LineID', 'string'],
    ['IssueCode', 'IssueCode', 'string', H],
    ['Source', 'Source', 'string'],
    ['Opened', 'Opened', 'dateTime', { format: 'dd mmm yyyy' }],
    ['Due', 'Due', 'dateTime', { format: 'dd mmm yyyy' }],
    ['Closed', 'Closed', 'dateTime', { format: 'dd mmm yyyy' }],
    ['Planned Days', 'PlannedDays', 'int64', { summarize: 'none' }],
    ['Complaint ID', 'ComplaintID', 'string'],
  ]],
]

const mType = { string: 'type text', int64: 'Int64.Type', double: 'type number', dateTime: 'type date', decimal: 'Currency.Type' }

function columnTmdl(table, [name, source, type, opts = {}], calcExpr) {
  const lines = [calcExpr ? `column ${q(name)} = ${calcExpr}` : `column ${q(name)}`]
  lines.push(`${T}dataType: ${type}`)
  if (opts.format || type === 'dateTime') lines.push(`${T}formatString: ${opts.format || 'dd mmm yyyy'}`)
  if (opts.hidden) lines.push(`${T}isHidden`)
  lines.push(`${T}lineageTag: ${tag(table + '.' + name)}`)
  const summarize = opts.summarize || (type === 'int64' || type === 'double' ? 'sum' : 'none')
  lines.push(`${T}summarizeBy: ${summarize}`)
  if (!calcExpr) lines.push(`${T}sourceColumn: ${source}`)
  if (opts.sortBy) lines.push(`${T}sortByColumn: ${q(opts.sortBy)}`)
  lines.push('')
  lines.push(`${T}annotation SummarizationSetBy = Automatic`)
  return lines.join('\n')
}

function importTable([name, csv, cols, calcCols = []]) {
  const types = cols.map(([, src, type]) => `{"${src}", ${mType[type]}}`).join(', ')
  const renames = cols.filter(([n, src]) => n !== src).map(([n, src]) => `{"${src}", "${n}"}`).join(', ')
  const m = [
    'let',
    `    Source = Csv.Document(File.Contents(DataFolder & "${csv}"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),`,
    '    Promoted = Table.PromoteHeaders(Source, [PromoteAllScalars = true]),',
    '    Nulls = Table.ReplaceValue(Promoted, "", null, Replacer.ReplaceValue, Table.ColumnNames(Promoted)),',
    `    Typed = Table.TransformColumnTypes(Nulls, {${types}}, "en-US"),`,
    renames ? `    Renamed = Table.RenameColumns(Typed, {${renames}})` : '    Renamed = Typed',
    'in',
    '    Renamed',
  ].join('\n')
  const parts = [`table ${q(name)}`, `${T}lineageTag: ${tag(name)}`, '']
  for (const c of cols) parts.push(indent(columnTmdl(name, [c[0], c[0], c[2], c[3]]), 1), '')
  for (const [cn, expr, type, opts] of calcCols) parts.push(indent(columnTmdl(name, [cn, null, type, opts], expr), 1), '')
  parts.push(`${T}partition ${q(name)} = m`, `${T}${T}mode: import`, `${T}${T}source =`, indent(m, 4), '')
  parts.push(`${T}annotation PBI_ResultType = Table`, '')
  return parts.join('\n')
}

function calcTable(name, expr, cols, extra = {}) {
  const parts = [`table ${q(name)}`, `${T}lineageTag: ${tag(name)}`]
  if (extra.dataCategory) parts.push(`${T}dataCategory: ${extra.dataCategory}`)
  if (extra.hidden) parts.push(`${T}isHidden`)
  parts.push('')
  for (const c of cols) {
    const [cn, type, opts = {}] = c
    const lines = [opts.expr ? `column ${q(cn)} = ${opts.expr}` : `column ${q(cn)}`, `${T}dataType: ${type}`]
    if (opts.format) lines.push(`${T}formatString: ${opts.format}`)
    if (opts.isKey) lines.push(`${T}isKey`)
    if (opts.hidden) lines.push(`${T}isHidden`)
    lines.push(`${T}lineageTag: ${tag(name + '.' + cn)}`, `${T}summarizeBy: ${opts.summarize || 'none'}`)
    if (!opts.expr) lines.push(`${T}sourceColumn: [${cn}]`)
    if (opts.sortBy) lines.push(`${T}sortByColumn: ${q(opts.sortBy)}`)
    lines.push('', `${T}annotation SummarizationSetBy = Automatic`)
    parts.push(indent(lines.join('\n'), 1), '')
  }
  parts.push(`${T}partition ${q(name)} = calculated`, `${T}${T}mode: import`, `${T}${T}source =`, indent(expr, 4), '')
  if (extra.measures) for (const m of extra.measures) parts.push(indent(measureTmdl(m), 1), '')
  parts.push(`${T}annotation PBI_Id = ${tag('id' + name).replace(/-/g, '')}`, '')
  return parts.join('\n')
}

// ---------------------------------------------------------------------------
// DAX helpers
// ---------------------------------------------------------------------------
const eur = (v) => `IF(ABS(${v}) >= 1000000, "€" & FORMAT(${v} / 1000000, "#,0.00") & "M", IF(ABS(${v}) >= 1000, "€" & FORMAT(${v} / 1000, "#,0.0") & "k", "€" & FORMAT(${v}, "#,0")))`
const prior = (m) => `VAR _s = MIN('Date'[Date])
VAR _e = MAX('Date'[Date])
VAR _n = INT(_e - _s) + 1
VAR _ps = _s - _n
VAR _pe = _s - 1
VAR _first = CALCULATE(MIN('Date'[Date]), ALL('Date'))
RETURN
    IF(
        _ps < _first,
        BLANK(),
        CALCULATE(${m}, REMOVEFILTERS('Date'), 'Date'[Date] >= _ps && 'Date'[Date] <= _pe)
    )`
const weightedTarget = (col, div = 1) => `VAR _p = [Produced]
RETURN
    IF(
        _p > 0,
        DIVIDE(SUMX(VALUES(Line[LineID]), CALCULATE([Produced] * MAX(Line[${col}]))), _p),
        AVERAGE(Line[${col}])
    )${div !== 1 ? ' / ' + div : ''}`
// ▲/▼ delta text vs prior period
const deltaText = (cur, prev) => `VAR _c = ${cur}
VAR _p = ${prev}
VAR _d = DIVIDE(_c - _p, _p)
RETURN
    IF(ISBLANK(_p) || ISBLANK(_c), "No prior period", IF(_d >= 0, "▲ ", "▼ ") & FORMAT(ABS(_d), "0.0%") & " vs prior period")`
const ratioColor = (ratio, higherBetter = false) => `VAR _r = ${ratio}
RETURN
    IF(ISBLANK(_r), "#A3A3AD", IF(${higherBetter ? '_r >= 1' : '_r <= 1'}, "#53C556", IF(${higherBetter ? '_r >= 0.9975' : '_r <= 1.25'}, "#FBB315", "#EB6263")))`

const measures = []
const M = (name, expr, fmt, folder, desc) => measures.push({ name, expr, fmt, folder, desc })

// ---------- 1. Base volumes & costs ----------
M('Produced', 'SUM(Production[Produced])', '#,0', '1 Base', 'Units produced')
M('Defective Units', 'SUM(Production[Defective])', '#,0', '1 Base', 'Units with at least one defect (scrap + rework)')
M('Passed Units', 'SUM(Production[Passed])', '#,0', '1 Base')
M('Defect Occurrences', 'SUM(DefectDetail[Occurrences])', '#,0', '1 Base', 'Defect occurrences (a unit can carry more than one)')
M('Scrap Units', 'SUM(DefectDetail[ScrapUnits])', '#,0', '1 Base')
M('Rework Units', 'SUM(DefectDetail[ReworkUnits])', '#,0', '1 Base')
M('Scrap Cost', 'SUM(DefectDetail[ScrapCost])', '€#,0', '1 Base')
M('Rework Cost', 'SUM(DefectDetail[ReworkCost])', '€#,0', '1 Base')
M('External Cost', 'SUM(Complaints[Cost])', '€#,0', '1 Base', 'External failure cost from customer complaints')
M('Customer Complaints', 'COUNTROWS(Complaints) + 0', '#,0', '1 Base')
M('Complaint Qty', 'SUM(Complaints[Qty])', '#,0', '1 Base')

// ---------- 2. KPIs ----------
M('Defect Rate PPM', 'DIVIDE([Defective Units], [Produced]) * 1000000', '#,0', '2 KPIs', 'Defective units per million produced')
M('FPY %', 'DIVIDE([Passed Units], [Produced])', '0.00%', '2 KPIs', 'First pass yield')
M('Scrap Rate %', 'DIVIDE(SUM(Production[Scrap]), [Produced])', '0.00%', '2 KPIs')
M('Rework Rate %', 'DIVIDE(SUM(Production[Rework]), [Produced])', '0.00%', '2 KPIs')
M('COPQ', '[Scrap Cost] + [Rework Cost] + [External Cost]', '€#,0', '2 KPIs', 'Cost of poor quality = scrap + rework + external failure')
M('COPQ per Unit', 'DIVIDE([COPQ], [Produced])', '€#,0.00', '2 KPIs')
M('Customer PPM', 'DIVIDE([Complaint Qty], [Produced]) * 1000000', '#,0', '2 KPIs')
M('DPU', 'DIVIDE([Defect Occurrences], [Produced])', '0.0000', '2 KPIs', 'Defects per unit')

// ---------- 3. Targets (volume weighted above line level) ----------
M('Target PPM', weightedTarget('Target PPM Value'), '#,0', '3 Targets')
M('Target FPY %', '1 - [Target PPM] / 1000000', '0.00%', '3 Targets')
M('Target Scrap %', weightedTarget('Target Scrap Pct Value', 100), '0.00%', '3 Targets')
M('Target Rework %', weightedTarget('Target Rework Pct Value', 100), '0.00%', '3 Targets')
M('Target COPQ per Unit', weightedTarget('Target COPQ Per Unit Value'), '€#,0.00', '3 Targets')
M('PPM Ratio', 'DIVIDE([Defect Rate PPM], [Target PPM])', '0.00', '3 Targets')
M('Scrap Ratio', 'DIVIDE([Scrap Rate %], [Target Scrap %])', '0.00', '3 Targets')
M('Rework Ratio', 'DIVIDE([Rework Rate %], [Target Rework %])', '0.00', '3 Targets')
M('COPQ Ratio', 'DIVIDE([COPQ per Unit], [Target COPQ per Unit])', '0.00', '3 Targets')
M('Targets Met', `IF(
    [Produced] > 0,
    INT([Defect Rate PPM] <= [Target PPM]) + INT([FPY %] >= [Target FPY %]) + INT([Scrap Rate %] <= [Target Scrap %])
        + INT([Rework Rate %] <= [Target Rework %]) + INT([COPQ per Unit] <= [Target COPQ per Unit])
)`, '0', '3 Targets')
M('Targets Met Text', 'IF(NOT ISBLANK([Targets Met]), FORMAT([Targets Met], "0") & " / 5")', '', '3 Targets')
M('PPM Color', ratioColor('[PPM Ratio]'), '', '3 Targets')
M('Scrap Color', ratioColor('[Scrap Ratio]'), '', '3 Targets')
M('Rework Color', ratioColor('[Rework Ratio]'), '', '3 Targets')
M('COPQ Color', ratioColor('[COPQ Ratio]'), '', '3 Targets')
M('FPY Color', ratioColor('DIVIDE([FPY %], [Target FPY %])', true), '', '3 Targets')

// ---------- 4. Status ----------
M('Status Level', `VAR _w = MAX([PPM Ratio], [Scrap Ratio])
RETURN
    IF(NOT ([Produced] > 0), BLANK(), IF(_w <= 1, 1, IF(_w <= 1.25, 2, 3)))`, '0', '4 Status', '1 = within target, 2 = up to 25 % above target, 3 = more than 25 % above (worst of PPM and scrap rate)')
M('Status Label', 'SWITCH([Status Level], 1, "Within target", 2, "Requires attention", 3, "Critical quality issue", "No production")', '', '4 Status')
M('Status Short', 'SWITCH([Status Level], 1, "On target", 2, "Attention", 3, "Critical", "No data")', '', '4 Status')
M('Status Color', 'SWITCH([Status Level], 1, "#0AAC23", 2, "#FBB315", 3, "#DC3C3D", "#6E6E78")', '', '4 Status')
M('Status Text Color', 'SWITCH([Status Level], 1, "#53C556", 2, "#FBB315", 3, "#EB6263", "#9C9CA6")', '', '4 Status')
M('Status Icon', 'IF(NOT ISBLANK([Status Level]), "●  " & [Status Short])', '', '4 Status')
M('Status Badge', 'IF(NOT ISBLANK([Status Level]), "● " & UPPER([Status Label]))', '', '4 Status')
M('Critical Lines', 'COUNTROWS(FILTER(VALUES(Line[LineID]), [Status Level] = 3)) + 0', '0', '4 Status')
M('Attention Lines', 'COUNTROWS(FILTER(VALUES(Line[LineID]), [Status Level] = 2)) + 0', '0', '4 Status')
M('On Target Lines', 'COUNTROWS(FILTER(VALUES(Line[LineID]), [Status Level] = 1)) + 0', '0', '4 Status')
M('Lines Below FPY Target', 'COUNTROWS(FILTER(VALUES(Line[LineID]), [FPY %] < [Target FPY %])) + 0', '0', '4 Status')
M('Marker Size', 'IF([Produced] > 0, 1)', '0', '4 Status', 'Constant bubble size for the shopfloor map markers')
M('Line Title', `IF(
    HASONEVALUE(Line[LineID]),
    SELECTEDVALUE(Line[Line Code]) & "  ·  " & UPPER(SELECTEDVALUE(Line[Line Name])) & "  ·  " & SELECTEDVALUE(Line[Product]),
    "All production lines"
)`, '', '4 Status')
M('Period Label', `FORMAT(MIN('Date'[Date]), "dd mmm yyyy") & " – " & FORMAT(MAX('Date'[Date]), "dd mmm yyyy") & "  ·  " & FORMAT(INT(MAX('Date'[Date]) - MIN('Date'[Date])) + 1, "0") & " days"`, '', '4 Status')

// ---------- 5. Prior period & deltas ----------
for (const [n, base, fmt] of [
  ['Produced Prior', '[Produced]', '#,0'],
  ['Defective Prior', '[Defective Units]', '#,0'],
  ['PPM Prior', '[Defect Rate PPM]', '#,0'],
  ['FPY Prior', '[FPY %]', '0.00%'],
  ['Scrap Rate Prior', '[Scrap Rate %]', '0.00%'],
  ['Rework Rate Prior', '[Rework Rate %]', '0.00%'],
  ['COPQ Prior', '[COPQ]', '€#,0'],
  ['Scrap Cost Prior', '[Scrap Cost]', '€#,0'],
  ['Rework Cost Prior', '[Rework Cost]', '€#,0'],
  ['Complaints Prior', '[Customer Complaints]', '#,0'],
])
  M(n, prior(base), fmt, '5 Prior period')
M('PPM Change %', 'DIVIDE([Defect Rate PPM] - [PPM Prior], [PPM Prior])', '+0.0%;-0.0%;0.0%', '5 Prior period')
M('Produced Note', deltaText('[Produced]', '[Produced Prior]'), '', '6 Card notes')
M('Defects Note', `FORMAT([Defect Occurrences], "#,0") & " occurrences  ·  " & ${'[Defects Delta]'}`, '', '6 Card notes')
M('Defects Delta', deltaText('[Defective Units]', '[Defective Prior]'), '', '6 Card notes')
M('PPM Note', `"Target " & FORMAT([Target PPM], "#,0") & "  ·  " & [PPM Delta]`, '', '6 Card notes')
M('PPM Delta', deltaText('[Defect Rate PPM]', '[PPM Prior]'), '', '6 Card notes')
M('Scrap Note', `"Target " & FORMAT([Target Scrap %], "0.00%") & "  ·  " & FORMAT([Scrap Units], "#,0") & " units"`, '', '6 Card notes')
M('Rework Note', `"Target " & FORMAT([Target Rework %], "0.00%") & "  ·  " & FORMAT([Rework Units], "#,0") & " units"`, '', '6 Card notes')
M('FPY Note', `"Target " & FORMAT([Target FPY %], "0.00%") & "  ·  " & FORMAT([Passed Units], "#,0") & " passed"`, '', '6 Card notes')
M('COPQ Note', `FORMAT([COPQ per Unit], "€0.00") & " / unit (target " & FORMAT([Target COPQ per Unit], "€0.00") & ")"`, '', '6 Card notes')
M('COPQ Delta', deltaText('[COPQ]', '[COPQ Prior]'), '', '6 Card notes')
M('Complaints Note', `FORMAT([Customer PPM], "#,0") & " customer PPM  ·  " & ${eur('[External Cost]')}`, '', '6 Card notes')
M('Scrap Cost Note', deltaText('[Scrap Cost]', '[Scrap Cost Prior]'), '', '6 Card notes')
M('Rework Cost Note', deltaText('[Rework Cost]', '[Rework Cost Prior]'), '', '6 Card notes')
M('Critical Note', `FORMAT([Attention Lines], "0") & " need attention  ·  " & FORMAT([On Target Lines], "0") & " on target"`, '', '6 Card notes')
M('Open CA Note', `FORMAT([Overdue CAs], "0") & " overdue  ·  " & FORMAT([Open 8D], "0") & " open 8D"`, '', '6 Card notes')

// ---------- 7. Quality management (state as of the end of the selected period) ----------
M('As Of Date', "MAX('Date'[Date])", 'dd mmm yyyy', '7 Quality management')
M('Open CAs', `VAR _a = [As Of Date]
RETURN
    COUNTROWS(
        FILTER(
            CorrectiveActions,
            CorrectiveActions[Opened] <= _a
                && (ISBLANK(CorrectiveActions[Closed]) || CorrectiveActions[Closed] > _a)
        )
    ) + 0`, '0', '7 Quality management', 'Corrective actions not closed at the end of the selected period (includes overdue)')
M('Overdue CAs', `VAR _a = [As Of Date]
RETURN
    COUNTROWS(
        FILTER(
            CorrectiveActions,
            CorrectiveActions[Opened] <= _a
                && (ISBLANK(CorrectiveActions[Closed]) || CorrectiveActions[Closed] > _a)
                && CorrectiveActions[Due Date] < _a
        )
    ) + 0`, '0', '7 Quality management')
M('Open 8D', `VAR _a = [As Of Date]
RETURN
    COUNTROWS(
        FILTER(EightD, EightD[Opened] <= _a && (ISBLANK(EightD[Closed]) || EightD[Closed] > _a))
    ) + 0`, '0', '7 Quality management')
M('CA State', `VAR _a = [As Of Date]
VAR _o = MAX(CorrectiveActions[Opened])
VAR _c = MAX(CorrectiveActions[Closed])
VAR _d = MAX(CorrectiveActions[Due Date])
RETURN
    IF(
        HASONEVALUE(CorrectiveActions[CA ID]) && _o <= _a,
        IF(NOT ISBLANK(_c) && _c <= _a, "Closed", IF(_d < _a, "Overdue", "Open"))
    )`, '', '7 Quality management')
M('CA State Color', 'SWITCH([CA State], "Overdue", "#EB6263", "Open", "#FBB315", "Closed", "#53C556", "#A3A3AD")', '', '7 Quality management')
M('CA Visible', `VAR _st = [CA State]
RETURN
    IF(
        _st = "Open" || _st = "Overdue" || (_st = "Closed" && MAX(CorrectiveActions[Closed]) >= MIN('Date'[Date])),
        1
    )`, '0', '7 Quality management', 'Open/overdue actions plus actions closed inside the selected period')
M('Days Overdue', `IF([CA State] = "Overdue", INT([As Of Date] - MAX(CorrectiveActions[Due Date])))`, '0', '7 Quality management')
M('8D Step', `VAR _a = [As Of Date]
VAR _o = MAX(EightD[Opened])
VAR _c = MAX(EightD[Closed])
VAR _p = MAX(EightD[Planned Days])
VAR _step = MIN(8, 1 + INT(DIVIDE(INT(_a - _o), _p) * 8))
RETURN
    IF(
        HASONEVALUE(EightD[8D ID]) && _o <= _a,
        IF(NOT ISBLANK(_c) && _c <= _a, "Closed", "D" & MAX(1, _step))
    )`, '', '7 Quality management')
M('Is Repeat Issue', `VAR _a = [As Of Date]
VAR _rs = MIN('Date'[Date])
VAR _line = SELECTEDVALUE(Issue[LineID])
VAR _cands =
    FILTER(
        CorrectiveActions,
        CorrectiveActions[Source] <> "Customer complaint"
            && NOT ISBLANK(CorrectiveActions[Closed])
            && CorrectiveActions[Closed] <= _a - 14
            && CorrectiveActions[PreProduced] > 0
            && CorrectiveActions[PreOccurrences] >= 5
    )
VAR _last = TOPN(1, _cands, CorrectiveActions[Opened], DESC, CorrectiveActions[CA ID], DESC)
VAR _closed = MAXX(_last, CorrectiveActions[Closed])
VAR _preRate = MAXX(_last, DIVIDE(CorrectiveActions[PreOccurrences], CorrectiveActions[PreProduced]))
VAR _postStart = MAX(_closed + 1, _rs)
VAR _postOcc =
    CALCULATE(
        SUM(DefectDetail[Occurrences]),
        REMOVEFILTERS('Date'),
        REMOVEFILTERS(Shift),
        'Date'[Date] >= _postStart && 'Date'[Date] <= _a
    )
VAR _postProd =
    CALCULATE(
        SUM(Production[Produced]),
        REMOVEFILTERS('Date'),
        REMOVEFILTERS(Shift),
        REMOVEFILTERS(Line),
        Line[LineID] = _line,
        'Date'[Date] >= _postStart && 'Date'[Date] <= _a
    )
RETURN
    IF(
        HASONEVALUE(Issue[Issue Code]),
        IF(
            NOT ISEMPTY(_last) && _postProd > 0 && _postOcc >= 8
                && DIVIDE(DIVIDE(_postOcc, _postProd), _preRate) >= 0.9,
            1,
            0
        )
    )`, '0', '7 Quality management', 'Issue recurring at >= 90 % of its pre-action rate after its corrective action was closed (closed >= 14 days before period end, >= 8 post-closure occurrences)')
M('Repeat Defects', 'SUMX(VALUES(Issue[Issue Code]), [Is Repeat Issue]) + 0', '0', '7 Quality management')
M('Supplier Share %', 'DIVIDE(CALCULATE([Defect Occurrences], KEEPFILTERS(NOT ISBLANK(Issue[Supplier]))), [Defect Occurrences]) + 0', '0.0%', '7 Quality management')
M('Supplier Note', `FORMAT(CALCULATE([Defect Occurrences], KEEPFILTERS(NOT ISBLANK(Issue[Supplier]))), "#,0") & " supplier-related occurrences"`, '', '7 Quality management')
M('Repeat Note', `"Recurred after CA closure"`, '', '7 Quality management')
M('Occurrence Share %', 'DIVIDE([Defect Occurrences], CALCULATE([Defect Occurrences], ALLSELECTED(Issue)))', '0.0%', '7 Quality management')
M('Presence %', `DIVIDE(
    CALCULATE(DISTINCTCOUNT(DefectDetail[Date])),
    CALCULATE(DISTINCTCOUNT(Production[Date]), REMOVEFILTERS(Issue))
)`, '0%', '7 Quality management', 'Share of production days on which the issue occurred')
M('Issue Flags', `IF(
    HASONEVALUE(Issue[Issue Code]),
    TRIM(IF([Is Repeat Issue] = 1, "↻ Repeat  ") & IF(NOT ISBLANK(SELECTEDVALUE(Issue[Supplier])), "⚑ " & SELECTEDVALUE(Issue[Supplier])))
)`, '', '7 Quality management')
M('Internal Failure Cost', '[Scrap Cost] + [Rework Cost]', '€#,0', '7 Quality management')
M('External Share %', 'DIVIDE([External Cost], [COPQ])', '0.0%', '7 Quality management')
M('External Note', `${eur('[External Cost]')} & " external  ·  " & FORMAT([External Share %], "0.0%") & " of COPQ"`, '', '7 Quality management')

// ---------- 8. Line comparison ----------
M('Performance Index', `IF([Produced] > 0, ([PPM Ratio] + [Scrap Ratio] + [Rework Ratio] + [COPQ Ratio]) / 4)`, '0.00', '8 Comparison', 'Mean actual/target ratio of PPM, scrap, rework and COPQ per unit. 1.00 = on target; lower is better.')
M('Attention Score', `VAR _pr = [PPM Ratio]
VAR _sr = [Scrap Ratio]
VAR _tr = [PPM Change %]
RETURN
    IF(
        [Produced] > 0,
        2 * MAX(0, _pr - 1) + 1.5 * MAX(0, _sr - 1)
            + IF(NOT ISBLANK(_tr) && _tr > 0.05, 1.2 * _tr, 0)
            + 0.2 * [Overdue CAs] + 0.15 * [Customer Complaints] + 0.08 * [Repeat Defects]
    )`, '0.00', '8 Comparison')
M('Attention Reasons', `VAR _pr = [PPM Ratio]
VAR _sr = [Scrap Ratio]
VAR _tr = [PPM Change %]
VAR _od = [Overdue CAs]
VAR _cc = [Customer Complaints]
VAR _rp = [Repeat Defects]
VAR _t =
    IF(_pr > 1, "PPM " & FORMAT(_pr - 1, "0%") & " over target; ")
        & IF(_sr > 1, "scrap " & FORMAT(_sr - 1, "0%") & " over target; ")
        & IF(NOT ISBLANK(_tr) && _tr > 0.05, "PPM up " & FORMAT(_tr, "0.0%") & "; ")
        & IF(_od > 0, _od & " overdue CA; ")
        & IF(_cc > 0, _cc & " complaint" & IF(_cc > 1, "s") & "; ")
        & IF(_rp > 0, _rp & " repeat defect" & IF(_rp > 1, "s") & "; ")
RETURN
    IF(LEN(_t) > 2, LEFT(_t, LEN(_t) - 2), "No open issues")`, '', '8 Comparison')
const lineTable = (cols) => `ADDCOLUMNS(
        VALUES(Line[LineID]),
        "@lbl", CALCULATE(MAX(Line[Line Label])),
        "@no", CALCULATE(MAX(Line[Line No]))${cols ? ',\n        ' + cols : ''}
    )`
const pick = (name, sortExpr, order, value, detail) => {
  M(name, `VAR _t = FILTER(${lineTable(`"@v", ${sortExpr}`)}, NOT ISBLANK([@v]))
VAR _b = TOPN(1, _t, [@v], ${order}, [@no], ASC)
RETURN
    MAXX(_b, [@lbl])`, '', '8 Comparison')
  M(name + ' Detail', `VAR _t = FILTER(${lineTable(`"@v", ${sortExpr}`)}, NOT ISBLANK([@v]))
VAR _b = TOPN(1, _t, [@v], ${order}, [@no], ASC)
VAR _id = MAXX(_b, Line[LineID])
RETURN
    CALCULATE(${detail}, Line[LineID] = _id)`, '', '8 Comparison')
}
pick('Best Line', '[Performance Index]', 'ASC', null, `"Index " & FORMAT([Performance Index], "0.00") & "  ·  " & [Targets Met] & "/5 targets met"`)
pick('Worst Line', '[Performance Index]', 'DESC', null, `"Index " & FORMAT([Performance Index], "0.00") & "  ·  " & [Targets Met] & "/5 targets met"`)
pick('Highest COPQ Line', '[COPQ]', 'DESC', null, `${eur('[COPQ]')} & "  ·  " & FORMAT(DIVIDE([COPQ], CALCULATE([COPQ], ALL(Line))), "0%") & " of plant COPQ"`)
pick('Highest PPM Line', '[Defect Rate PPM]', 'DESC', null, `FORMAT([Defect Rate PPM], "#,0") & " PPM vs " & FORMAT([Target PPM], "#,0") & " target"`)
pick('Attention Line', '[Attention Score]', 'DESC', null, `[Attention Reasons]`)

// ---------- 9. Target vs actual table (TargetMetric rows) ----------
M('Target Actual', `SWITCH(
    SELECTEDVALUE(TargetMetric[Key]),
    "ppm", FORMAT([Defect Rate PPM], "#,0"),
    "fpy", FORMAT([FPY %], "0.00%"),
    "scrap", FORMAT([Scrap Rate %], "0.00%"),
    "rework", FORMAT([Rework Rate %], "0.00%"),
    "copq", FORMAT([COPQ per Unit], "€0.00")
)`, '', '9 Target table')
M('Target Value', `SWITCH(
    SELECTEDVALUE(TargetMetric[Key]),
    "ppm", FORMAT([Target PPM], "#,0"),
    "fpy", FORMAT([Target FPY %], "0.00%"),
    "scrap", FORMAT([Target Scrap %], "0.00%"),
    "rework", FORMAT([Target Rework %], "0.00%"),
    "copq", FORMAT([Target COPQ per Unit], "€0.00")
)`, '', '9 Target table')
M('Target Met Flag', `SWITCH(
    SELECTEDVALUE(TargetMetric[Key]),
    "ppm", INT([Defect Rate PPM] <= [Target PPM]),
    "fpy", INT([FPY %] >= [Target FPY %]),
    "scrap", INT([Scrap Rate %] <= [Target Scrap %]),
    "rework", INT([Rework Rate %] <= [Target Rework %]),
    "copq", INT([COPQ per Unit] <= [Target COPQ per Unit])
)`, '0', '9 Target table')
M('Target Gap', `SWITCH(
    SELECTEDVALUE(TargetMetric[Key]),
    "ppm", FORMAT([PPM Ratio] - 1, "+0.0%;-0.0%"),
    "fpy", FORMAT(([FPY %] - [Target FPY %]) * 100, "+0.00;-0.00") & " pp",
    "scrap", FORMAT([Scrap Ratio] - 1, "+0.0%;-0.0%"),
    "rework", FORMAT([Rework Ratio] - 1, "+0.0%;-0.0%"),
    "copq", FORMAT([COPQ Ratio] - 1, "+0.0%;-0.0%")
)`, '', '9 Target table')
M('Target Met Icon', 'IF([Produced] > 0, IF([Target Met Flag] = 1, "✓  Met", "✕  Missed"))', '', '9 Target table')
M('Target Met Color', 'IF([Target Met Flag] = 1, "#53C556", "#EB6263")', '', '9 Target table')

// ---------- 10. Quality management insights (ranked sentences) ----------
const insightCore = `VAR _L =
    ADDCOLUMNS(
        VALUES(Line[LineID]),
        "@nm", CALCULATE(MAX(Line[Line Insight Name])),
        "@sh", CALCULATE(MAX(Line[Line Short])),
        "@no", CALCULATE(MAX(Line[Line No])),
        "@scrap", [Scrap Cost],
        "@ppm", [Defect Rate PPM],
        "@tppm", [Target PPM],
        "@fpy", [FPY %],
        "@tfpy", [Target FPY %],
        "@trend", [PPM Change %],
        "@copq", [COPQ],
        "@od", [Overdue CAs],
        "@cc", [Customer Complaints],
        "@rep", [Repeat Defects]
    )
VAR _pScrap = [Scrap Cost]
VAR _pCopq = [COPQ]
VAR _pOcc = [Defect Occurrences]
VAR _pCC = [Customer Complaints]
-- 1 scrap-cost concentration
VAR _t1 = TOPN(1, _L, [@scrap], DESC, [@no], ASC)
VAR _v1 = MAXX(_t1, [@scrap])
VAR _sh1 = DIVIDE(_v1, _pScrap)
VAR _s1 = IF(_sh1 > 0.25, "critical", "warning")
VAR _x1 = MAXX(_t1, [@nm]) & " accounts for the highest share of total scrap cost: " & FORMAT(_sh1, "0.0%") & " (" & ${eur('_v1')} & " of " & ${eur('_pScrap')} & ")."
-- 2 highest defect rate
VAR _t2 = TOPN(1, _L, [@ppm], DESC, [@no], ASC)
VAR _r2 = DIVIDE(MAXX(_t2, [@ppm]), MAXX(_t2, [@tppm]))
VAR _s2 = IF(_r2 > 1.25, "critical", IF(_r2 > 1, "warning", "info"))
VAR _x2 = MAXX(_t2, [@nm]) & " has the highest defect rate at " & FORMAT(MAXX(_t2, [@ppm]), "#,0") & " PPM — "
    & IF(_r2 > 1, FORMAT(_r2 - 1, "0.0%") & " above", FORMAT(1 - _r2, "0.0%") & " below") & " its " & FORMAT(MAXX(_t2, [@tppm]), "#,0") & " PPM target."
-- 3 lowest FPY
VAR _t3 = TOPN(1, _L, [@fpy], ASC, [@no], ASC)
VAR _s3 = IF(MAXX(_t3, [@fpy]) < MAXX(_t3, [@tfpy]), "warning", "info")
VAR _x3 = MAXX(_t3, [@nm]) & " has the lowest first-pass yield at " & FORMAT(MAXX(_t3, [@fpy]), "0.00%") & " (target " & FORMAT(MAXX(_t3, [@tfpy]), "0.00%") & ")."
-- 4 largest defect category
VAR _C = ADDCOLUMNS(VALUES(Category[CategoryID]), "@lbl", CALCULATE(MAX(Category[Category])), "@so", CALCULATE(MAX(Category[Sort Order])), "@o", [Defect Occurrences])
VAR _t4 = TOPN(1, _C, [@o], DESC, [@so], ASC)
VAR _cat = MAXX(_t4, Category[CategoryID])
VAR _CL = ADDCOLUMNS(VALUES(Line[LineID]), "@nm", CALCULATE(MAX(Line[Line Insight Name])), "@no", CALCULATE(MAX(Line[Line No])), "@o", CALCULATE([Defect Occurrences], Category[CategoryID] = _cat))
VAR _t4l = TOPN(1, _CL, [@o], DESC, [@no], ASC)
VAR _s4 = "info"
VAR _x4 = MAXX(_t4, [@lbl]) & " represent the largest category of internal quality failures: " & FORMAT(DIVIDE(MAXX(_t4, [@o]), _pOcc), "0.0%") & " of " & FORMAT(_pOcc, "#,0") & " defect occurrences, led by " & MAXX(_t4l, [@nm]) & "."
-- 5 lines below FPY target
VAR _B = FILTER(_L, [@fpy] < [@tfpy])
VAR _nb = COUNTROWS(_B) + 0
VAR _s5 = IF(_nb >= 3, "critical", IF(_nb > 0, "warning", "positive"))
VAR _x5 =
    IF(
        _nb = 0,
        "All ten production lines are meeting their first-pass-yield targets.",
        IF(_nb = 1, "One production line is", SWITCH(_nb, 2, "Two", 3, "Three", 4, "Four", 5, "Five", 6, "Six", 7, "Seven", 8, "Eight", 9, "Nine", 10, "Ten") & " production lines are")
            & " currently below FPY target: " & CONCATENATEX(_B, [@sh], ", ", [@no], ASC) & "."
    )
-- 6 strongest deterioration / improvement vs prior period
VAR _W = FILTER(_L, NOT ISBLANK([@trend]))
VAR _t6 = TOPN(1, _W, [@trend], DESC, [@no], ASC)
VAR _v6 = MAXX(_t6, [@trend])
VAR _s6 = IF(_v6 > 0.2, "critical", "warning")
VAR _x6 = IF(_v6 > 0.05, MAXX(_t6, [@nm]) & " shows the strongest deterioration: defect rate up " & FORMAT(_v6, "0.0%") & " versus the previous period of equal length.")
VAR _t7 = TOPN(1, _W, [@trend], ASC, [@no], ASC)
VAR _v7 = MAXX(_t7, [@trend])
VAR _s7 = "positive"
VAR _x7 = IF(_v7 < -0.05, MAXX(_t7, [@nm]) & " is the most improved line: defect rate down " & FORMAT(-_v7, "0.0%") & " versus the previous period.")
-- 8 COPQ Pareto
VAR _t8 = TOPN(3, _L, [@copq], DESC, [@no], ASC)
VAR _s8 = "info"
VAR _x8 = "Three lines (" & CONCATENATEX(_t8, [@sh], ", ", [@copq], DESC) & ") generate " & FORMAT(DIVIDE(SUMX(_t8, [@copq]), _pCopq), "0.0%") & " of plant COPQ (" & ${eur('_pCopq')} & "); prioritise cost-reduction projects there."
-- 9 overdue corrective actions
VAR _od = SUMX(_L, [@od])
VAR _t9 = TOPN(1, _L, [@od], DESC, [@no], ASC)
VAR _s9 = IF(_od = 0, "positive", IF(_od >= 5, "critical", "warning"))
VAR _x9 =
    IF(
        _od = 0,
        "No corrective actions are overdue at the end of the selected period.",
        _od & IF(_od > 1, " corrective actions are", " corrective action is") & " overdue plant-wide; " & MAXX(_t9, [@nm]) & " holds the most (" & MAXX(_t9, [@od]) & ")."
    )
-- 10 supplier quality
VAR _S = FILTER(ADDCOLUMNS(FILTER(VALUES(Issue[Supplier]), NOT ISBLANK(Issue[Supplier])), "@o", [Defect Occurrences]), [@o] > 0)
VAR _t10 = TOPN(1, _S, [@o], DESC, Issue[Supplier], ASC)
VAR _sup = DIVIDE(SUMX(_S, [@o]), _pOcc)
VAR _s10 = IF(_sup > 0.12, "warning", "info")
VAR _x10 = IF(NOT ISEMPTY(_S), "Supplier-related defects account for " & FORMAT(_sup, "0.0%") & " of internal defect occurrences; " & MAXX(_t10, Issue[Supplier]) & " is the largest contributor (" & FORMAT(MAXX(_t10, [@o]), "#,0") & " occurrences).")
-- 11 external failures
VAR _t11 = TOPN(1, _L, [@cc], DESC, [@no], ASC)
VAR _s11 = IF(_pCC = 0, "positive", IF(_pCC > 10, "warning", "info"))
VAR _x11 =
    IF(
        _pCC = 0,
        "No customer complaints were received in the selected period.",
        _pCC & " customer complaint" & IF(_pCC > 1, "s") & " (" & FORMAT([Complaint Qty], "#,0") & " parts, " & FORMAT([Customer PPM], "#,0") & " customer PPM) cost " & ${eur('[External Cost]')}
            & "; " & MAXX(_t11, [@nm]) & " has the most (" & MAXX(_t11, [@cc]) & ")."
    )
-- 12 repeat defects
VAR _rep = SUMX(_L, [@rep])
VAR _t12 = TOPN(1, _L, [@rep], DESC, [@no], ASC)
VAR _s12 = "warning"
VAR _x12 = IF(_rep > 0, _rep & " defect" & IF(_rep > 1, "s have", " has") & " recurred after corrective-action closure (failed effectiveness check); " & MAXX(_t12, [@nm]) & " leads with " & MAXX(_t12, [@rep]) & ".")
-- 13 top single issue
VAR _I = FILTER(ADDCOLUMNS(VALUES(Issue[Issue Code]), "@o", [Defect Occurrences]), [@o] > 0)
VAR _t13 = TOPN(1, _I, [@o], DESC, Issue[Issue Code], ASC)
VAR _ic = MAXX(_t13, Issue[Issue Code])
VAR _s13 = "info"
VAR _x13 =
    IF(
        NOT ISEMPTY(_I),
        "Top recurring issue plant-wide: “" & CALCULATE(MAX(Issue[Description]), Issue[Issue Code] = _ic) & "” on Line " & MID(_ic, 2, 2)
            & " (" & FORMAT(MAXX(_t13, [@o]), "#,0") & " occurrences, " & LOWER(MAXX(FILTER(ALL(Issue), Issue[Issue Code] = _ic), RELATED(Category[Category]))) & ")."
    )
VAR _All =
    UNION(
        ROW("i", 1, "s", _s1, "x", _x1), ROW("i", 2, "s", _s2, "x", _x2), ROW("i", 3, "s", _s3, "x", _x3),
        ROW("i", 4, "s", _s4, "x", _x4), ROW("i", 5, "s", _s5, "x", _x5), ROW("i", 6, "s", _s6, "x", _x6),
        ROW("i", 7, "s", _s7, "x", _x7), ROW("i", 8, "s", _s8, "x", _x8), ROW("i", 9, "s", _s9, "x", _x9),
        ROW("i", 10, "s", _s10, "x", _x10), ROW("i", 11, "s", _s11, "x", _x11), ROW("i", 12, "s", _s12, "x", _x12),
        ROW("i", 13, "s", _s13, "x", _x13)
    )
VAR _F = ADDCOLUMNS(FILTER(_All, LEN([x]) > 0), "k", SWITCH([s], "critical", 0, "warning", 1, "info", 2, 3) * 100 + [i])
VAR _R = ADDCOLUMNS(_F, "rk", RANKX(_F, [k], , ASC))
VAR _slot = SELECTEDVALUE(InsightSlot[Slot])
VAR _row = FILTER(_R, [rk] = _slot)`
M('Insight Text', `IF(
    [Produced] > 0 && HASONEVALUE(InsightSlot[Slot]),
    ${indent(insightCore, 1).trimStart()}
    RETURN
        MAXX(_row, [x])
)`, '', '10 Insights', 'Rule-based management insight for the InsightSlot row (ranked by severity)')
M('Insight Severity', `IF(
    [Produced] > 0 && HASONEVALUE(InsightSlot[Slot]),
    ${indent(insightCore, 1).trimStart()}
    RETURN
        UPPER(MAXX(_row, [s]))
)`, '', '10 Insights')
M('Insight Color', 'SWITCH([Insight Severity], "CRITICAL", "#EB6263", "WARNING", "#FBB315", "POSITIVE", "#53C556", "#A78BFA")', '', '10 Insights')
M('Insight Badge', 'IF(NOT ISBLANK([Insight Severity]), "●  " & [Insight Severity])', '', '10 Insights')

function measureTmdl(m) {
  const multi = m.expr.includes('\n')
  const lines = [multi ? `measure ${q(m.name)} =\n${indent(m.expr, 2)}` : `measure ${q(m.name)} = ${m.expr}`]
  if (m.fmt) lines.push(`${T}formatString: ${m.fmt}`)
  if (m.folder) lines.push(`${T}displayFolder: ${m.folder}`)
  lines.push(`${T}lineageTag: ${tag('measure.' + m.name)}`)
  if (m.desc) lines.unshift(`/// ${m.desc}`)
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Write files
// ---------------------------------------------------------------------------
fs.rmSync(DEF, { recursive: true, force: true })
fs.mkdirSync(path.join(DEF, 'tables'), { recursive: true })
const w = (rel, text) => fs.writeFileSync(path.join(DEF, rel), text.replace(/\r?\n/g, '\r\n'), 'utf8')

for (const t of tables) w(`tables/${t[0]}.tmdl`, importTable(t))
w('tables/Date.tmdl', calcTable('Date', 'CALENDAR(DATE(2026, 6, 6), DATE(2026, 12, 4))', [
  ['Date', 'dateTime', { format: 'dd mmm yyyy', isKey: true }],
  ['Week Start', 'dateTime', { format: 'dd mmm', expr: "'Date'[Date] - WEEKDAY('Date'[Date], 3)" }],
  ['Week', 'string', { expr: '"W" & FORMAT(WEEKNUM(\'Date\'[Date], 21), "00")', sortBy: 'Week Start' }],
  ['Month', 'string', { expr: "FORMAT('Date'[Date], \"mmm yyyy\")", sortBy: 'Month Start' }],
  ['Month Start', 'dateTime', { format: 'mmm yyyy', expr: "DATE(YEAR('Date'[Date]), MONTH('Date'[Date]), 1)", hidden: true }],
], { dataCategory: 'Time' }))
w('tables/TargetMetric.tmdl', calcTable('TargetMetric', `DATATABLE(
    "Metric", STRING, "Key", STRING, "Sort", INTEGER,
    {
        { "Defect rate (PPM)", "ppm", 1 },
        { "First pass yield", "fpy", 2 },
        { "Scrap rate", "scrap", 3 },
        { "Rework rate", "rework", 4 },
        { "COPQ per unit", "copq", 5 }
    }
)`, [
  ['Metric', 'string', { sortBy: 'Sort' }],
  ['Key', 'string', { hidden: true }],
  ['Sort', 'int64', { hidden: true }],
]))
w('tables/InsightSlot.tmdl', calcTable('InsightSlot', 'SELECTCOLUMNS(GENERATESERIES(1, 13, 1), "Slot", [Value])', [['Slot', 'int64', { format: '0' }]]))
w('tables/_Measures.tmdl', calcTable('_Measures', 'ROW("Hidden", BLANK())', [['Hidden', 'string', { hidden: true }]], { measures }))

const rel = (from, to, extra = '') => `relationship ${tag('rel.' + from + to)}\n${T}fromColumn: ${from}\n${T}toColumn: ${to}${extra}\n`
w('relationships.tmdl', [
  rel('Production.LineID', 'Line.LineID'),
  rel("Production.Date", "'Date'.Date"),
  rel('Production.ShiftID', 'Shift.ShiftID'),
  rel('DefectDetail.IssueCode', "Issue.'Issue Code'"),
  rel("DefectDetail.Date", "'Date'.Date"),
  rel('DefectDetail.ShiftID', 'Shift.ShiftID'),
  rel('Issue.LineID', 'Line.LineID'),
  rel('Issue.CategoryID', 'Category.CategoryID'),
  rel('Complaints.IssueCode', "Issue.'Issue Code'"),
  rel("Complaints.Date", "'Date'.Date"),
  rel('CorrectiveActions.IssueCode', "Issue.'Issue Code'"),
  rel('EightD.IssueCode', "Issue.'Issue Code'"),
].join('\n'))

w('expressions.tmdl', `expression DataFolder = "${DATA_FOLDER}" meta [IsParameterQuery = true, Type = "Text", IsParameterQueryRequired = true]
${T}lineageTag: ${tag('expr.DataFolder')}

${T}annotation PBI_ResultType = Text
`)
const order = [...tables.map((t) => t[0]), 'Date', 'TargetMetric', 'InsightSlot', '_Measures']
w('model.tmdl', `model Model
${T}culture: en-US
${T}defaultPowerBIDataSourceVersion: powerBI_V3
${T}discourageImplicitMeasures
${T}sourceQueryCulture: en-US
${T}dataAccessOptions
${T}${T}legacyRedirects
${T}${T}returnErrorValuesAsNull

annotation __PBI_TimeIntelligenceEnabled = 0

annotation PBI_QueryOrder = ["DataFolder",${tables.map((t) => `"${t[0]}"`).join(',')}]

annotation PBI_ProTooling = ["DevMode"]

${order.map((n) => `ref table ${q(n)}`).join('\n')}

ref cultureInfo en-US
`)
w('database.tmdl', `database\n${T}compatibilityLevel: 1600\n`)
fs.mkdirSync(path.join(DEF, 'cultures'), { recursive: true })
w('cultures/en-US.tmdl', 'cultureInfo en-US\n')

fs.writeFileSync(path.join(MODEL, 'definition.pbism'), JSON.stringify({ $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json', version: '4.2', settings: {} }, null, 2))
fs.writeFileSync(path.join(MODEL, '.platform'), JSON.stringify({ $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json', metadata: { type: 'SemanticModel', displayName: 'SM Shopfloor Quality' }, config: { version: '2.0', logicalId: 'f3b1c2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d' } }, null, 2))
console.log(`Model written: ${tables.length + 4} tables, ${measures.length} measures`)
