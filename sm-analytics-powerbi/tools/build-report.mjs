// Generates the PBIR report pages for "SM Shopfloor Quality" from the approved spec
// (../docs/report-spec.md): dark SM Analytics theme, 1920x1080 pages on a 12x12 grid.
//   node tools/build-report.mjs
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPORT = path.join(root, 'SM Shopfloor Quality.Report')
const DEF = path.join(REPORT, 'definition')
const RES = path.join(REPORT, 'StaticResources', 'RegisteredResources')
const VIS_DIR = path.join(root, 'visual-shopfloor3d')
const VISUAL3D = JSON.parse(fs.readFileSync(path.join(VIS_DIR, 'pbiviz.json'), 'utf8')).visual
const SCHEMA = {
  page: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
  visual: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.9.0/schema.json',
  pages: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.1.0/schema.json',
}
const hex = (s, n = 20) => crypto.createHash('md5').update('smr:' + s).digest('hex').slice(0, n)

// ---------- palette ----------
const C = {
  page: '#0A0A0C', panel: '#121216', panel2: '#17171C', edge: '#26262E', ink: '#EDEDF0', ink2: '#A3A3AD', ink3: '#76767F',
  brand: '#8B5CF6', brand2: '#A78BFA', violet: '#9887EF', orange: '#E76624', aqua: '#00A888', target: '#D9D9E0',
  ok: '#0AAC23', warn: '#FBB315', crit: '#DC3C3D',
}
const FONT = { display: 'Bahnschrift', body: 'Segoe UI', semi: 'Segoe UI Semibold' }

// ---------- grid ----------
const CANVAS = { w: 1920, h: 1080, m: 32, g: 24 }
const cw = (CANVAS.w - 2 * CANVAS.m - 11 * CANVAS.g) / 12
const rh = (CANVAS.h - 2 * CANVAS.m - 11 * CANVAS.g) / 12
function rect([c0, r0, c1, r1]) {
  const x = CANVAS.m + (c0 - 1) * (cw + CANVAS.g)
  const y = CANVAS.m + (r0 - 1) * (rh + CANVAS.g)
  return { x: Math.round(x), y: Math.round(y), width: Math.round((c1 - c0) * cw + (c1 - c0 - 1) * CANVAS.g), height: Math.round((r1 - r0) * rh + (r1 - r0 - 1) * CANVAS.g) }
}
// split a rect horizontally into n slots (gutter g)
function slots(r, n, g = CANVAS.g) {
  const w = (r.width - (n - 1) * g) / n
  return Array.from({ length: n }, (_, i) => ({ x: Math.round(r.x + i * (w + g)), y: r.y, width: Math.round(w), height: r.height }))
}
function vsplit(r, parts, g = 12) {
  const total = parts.reduce((a, b) => a + b, 0)
  const avail = r.height - (parts.length - 1) * g
  let y = r.y
  return parts.map((p) => {
    const h = Math.round((avail * p) / total)
    const o = { x: r.x, y, width: r.width, height: h }
    y += h + g
    return o
  })
}

// ---------- expression helpers ----------
const L = (v) => ({ expr: { Literal: { Value: typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : typeof v === 'boolean' ? String(v) : Number.isInteger(v) && false ? `${v}L` : `${v}D` } } })
const Lint = (v) => ({ expr: { Literal: { Value: `${v}L` } } })
const col = (c) => ({ solid: { color: L(c) } })
const mfield = (m) => ({ Measure: { Expression: { SourceRef: { Entity: '_Measures' } }, Property: m } })
const cfield = (t, c) => ({ Column: { Expression: { SourceRef: { Entity: t } }, Property: c } })
const colorM = (m) => ({ solid: { color: { expr: mfield(m) } } })
const M = (m, displayName) => ({ field: mfield(m), queryRef: `_Measures.${m}`, nativeQueryRef: displayName || m, ...(displayName ? { displayName } : {}) })
const Col = (t, c, displayName) => ({ field: cfield(t, c), queryRef: `${t}.${c}`, nativeQueryRef: displayName || c, ...(displayName ? { displayName } : {}) })
const Sum = (t, c) => ({ field: { Aggregation: { Expression: cfield(t, c), Function: 0 } }, queryRef: `Sum(${t}.${c})`, nativeQueryRef: `Sum of ${c}` })
const sortBy = (fieldExpr, dir = 'Descending') => ({ sort: [{ field: fieldExpr, direction: dir }], isDefaultSort: true })
const wildcard = (metadata) => ({ data: [{ dataViewWildcard: { matchingOption: 1 } }], ...(metadata ? { metadata } : {}) })

// ---------- visual container chrome ----------
function chrome({ title, subtitle, bg = C.panel, border = true, pad = 12, alt, transparent = false } = {}) {
  const o = {
    background: [{ properties: { show: L(!transparent), color: col(bg), transparency: L(0) } }],
    border: [{ properties: { show: L(border && !transparent), color: col(C.edge), radius: L(10), width: L(1) } }],
    padding: [{ properties: { top: L(pad), bottom: L(pad), left: L(pad + 2), right: L(pad + 2) } }],
    dropShadow: [{ properties: { show: L(false) } }],
    visualHeader: [{ properties: { show: L(false) } }],
  }
  if (title) {
    o.title = [{ properties: { show: L(true), text: L(title), fontColor: col(C.ink), fontSize: L(13), fontFamily: L(FONT.semi), heading: L('Heading3'), titleWrap: L(false) } }]
    if (subtitle) o.subTitle = [{ properties: { show: L(true), text: L(subtitle), fontColor: col(C.ink3), fontSize: L(10), fontFamily: L(FONT.body) } }]
  } else o.title = [{ properties: { show: L(false) } }]
  if (alt) o.general = [{ properties: { altText: L(alt) } }]
  return o
}

// ---------- page/visual registry ----------
const pages = []
let z = 1000
function page(key, displayName, opts = {}) {
  const p = { key, name: hex('page:' + key), displayName, visuals: [], ...opts }
  pages.push(p)
  z = 1000
  return p
}
// Header band: layouts are authored for a 104 px band (rule at y=104, body from y=124 to 1048).
// fitLayout() stretches the band to HEADER.band px and moves/scales the body below it proportionally,
// so the page keeps its 1080 px height. Tooltip pages are left as authored.
const HEADER = { band: 180, bodyTop: 200 }
function fitLayout(p, pos) {
  if (pos.abs) {
    const { abs, ...rest } = pos
    return rest
  }
  if (p.tooltip) return pos
  const AUTH_BAND = 104, AUTH_BODY = 124, BOTTOM = 1048
  if (pos.y < 110) {
    const k = HEADER.band / AUTH_BAND
    return { ...pos, y: Math.round(pos.y * k), height: pos.height > 10 ? Math.round(pos.height * k) : pos.height }
  }
  const k = (BOTTOM - HEADER.bodyTop) / (BOTTOM - AUTH_BODY)
  const top = HEADER.bodyTop + (pos.y - AUTH_BODY) * k
  const bottom = HEADER.bodyTop + (pos.y + pos.height - AUTH_BODY) * k
  return { ...pos, y: Math.round(top), height: Math.round(bottom - top) }
}
function add(p, key, pos, visual, extra = {}) {
  z += 100
  p.visuals.push({ $schema: SCHEMA.visual, name: hex(p.key + ':' + key), position: { ...fitLayout(p, pos), z, tabOrder: z }, visual, ...extra })
}

// ---------- reusable visuals ----------
function textbox(p, key, pos, text, { size = 22, color = C.ink, font = FONT.display, sub, subColor = C.ink3, subSize = 11 } = {}) {
  const paragraphs = [{ textRuns: [{ value: text, textStyle: { fontFamily: font, fontSize: `${size}px`, color } }], horizontalTextAlignment: 'left' }]
  if (sub) paragraphs.push({ textRuns: [{ value: sub, textStyle: { fontFamily: FONT.body, fontSize: `${subSize}px`, color: subColor } }], horizontalTextAlignment: 'left' })
  add(p, key, pos, {
    visualType: 'textbox',
    objects: { general: [{ properties: { paragraphs } }] },
    visualContainerObjects: { ...chrome({ transparent: true, pad: 0 }) },
  })
}

function brandBar(p) {
  // thin violet rule under the header band
  add(p, 'brandrule', { x: 32, y: 104, width: 1856, height: 2 }, {
    visualType: 'shape',
    objects: {
      shape: [{ properties: { tileShape: L('rectangle') } }],
      fill: [{ properties: { show: L(true) } }, { properties: { fillColor: col(C.edge), transparency: L(0) }, selector: { id: 'default' } }],
      outline: [{ properties: { show: L(false) } }],
    },
    visualContainerObjects: { ...chrome({ transparent: true, pad: 0 }) },
  })
}

function button(p, key, pos, label, link, { active = false, primary = false, icon, tooltip, size = 12 } = {}) {
  const fill = active ? '#221A38' : primary ? '#2A1F48' : C.panel
  const stroke = active || primary ? C.brand : C.edge
  const textColor = active ? '#FFFFFF' : primary ? C.brand2 : C.ink2
  const visualLink = { show: L(true), type: L(link.type) }
  if (link.page) visualLink.navigationSection = L(link.page)
  if (link.drill) visualLink.drillthroughSection = L(link.drill)
  if (tooltip) visualLink.tooltip = L(tooltip)
  if (link.disabledTooltip) visualLink.disabledTooltip = L(link.disabledTooltip)
  add(p, key, pos, {
    visualType: 'actionButton',
    objects: {
      text: [
        { properties: { show: L(true) } },
        { properties: { text: L(label), fontSize: L(size), fontFamily: L(FONT.display), fontColor: col(textColor), horizontalAlignment: L('center'), bold: L(false) }, selector: { id: 'default' } },
        { properties: { fontColor: col('#FFFFFF') }, selector: { id: 'hover' } },
        { properties: { fontColor: col(C.ink3) }, selector: { id: 'disabled' } },
      ],
      icon: [{ properties: { show: L(!!icon) } }, ...(icon ? [{ properties: { shapeType: L(icon), placement: L('left'), lineColor: col(textColor), lineWeight: L(2) }, selector: { id: 'default' } }] : [])],
      fill: [
        { properties: { show: L(true) } },
        { properties: { fillColor: col(fill), transparency: L(0) }, selector: { id: 'default' } },
        { properties: { fillColor: col('#2E2350'), transparency: L(0) }, selector: { id: 'hover' } },
        { properties: { fillColor: col(C.panel), transparency: L(0) }, selector: { id: 'disabled' } },
      ],
      outline: [
        { properties: { show: L(true) } },
        { properties: { lineColor: col(stroke), weight: L(1), transparency: L(0) }, selector: { id: 'default' } },
        { properties: { lineColor: col(C.brand2) }, selector: { id: 'hover' } },
        { properties: { lineColor: col(C.edge) }, selector: { id: 'disabled' } },
      ],
      shape: [{ properties: { tileShape: L('rectangleRounded'), roundEdge: Lint(8) } }, { properties: { tileShape: L('rectangleRounded') }, selector: { id: 'default' } }],
    },
    visualContainerObjects: { ...chrome({ transparent: true, pad: 0 }), visualLink: [{ properties: visualLink }] },
    drillFilterOtherVisuals: true,
  }, { howCreated: 'InsertVisualButton' })
}

function dateSlicer(p, pos) {
  add(p, 'dateslicer', pos, {
    visualType: 'slicer',
    syncGroup: { groupName: 'DateRange', fieldChanges: true, filterChanges: true },
    query: { queryState: { Values: { projections: [Col('Date', 'Date')] } } },
    objects: {
      data: [{ properties: { mode: L('Between'), startDate: { expr: { Literal: { Value: "datetime'2026-11-05T00:00:00'" } } }, endDate: { expr: { Literal: { Value: "datetime'2026-12-04T00:00:00'" } } } } }],
      header: [{ properties: { show: L(true), text: L('PRODUCTION PERIOD'), fontColor: col(C.ink3), textSize: L(12), fontFamily: L(FONT.display) } }],
      date: [{ properties: { fontColor: col(C.ink), background: col(C.panel2), textSize: L(15) } }],
      general: [{
        properties: {
          filter: {
            filter: {
              Version: 2,
              From: [{ Name: 'd', Entity: 'Date', Type: 0 }],
              Where: [{
                // Desktop's date-range slicer state: >= start AND < day after end
                Condition: {
                  And: {
                    Left: { Comparison: { ComparisonKind: 2, Left: { Column: { Expression: { SourceRef: { Source: 'd' } }, Property: 'Date' } }, Right: { Literal: { Value: "datetime'2026-11-05T00:00:00'" } } } },
                    Right: { Comparison: { ComparisonKind: 3, Left: { Column: { Expression: { SourceRef: { Source: 'd' } }, Property: 'Date' } }, Right: { Literal: { Value: "datetime'2026-12-05T00:00:00'" } } } },
                  },
                },
              }],
            },
          },
        },
      }],
    },
    visualContainerObjects: chrome({ pad: 6, alt: 'Date range slicer for the production period, synced across all pages. Default: last 30 days of data.' }),
  })
}

// KPI card: value + label + reference label (note measure); optional field-driven value colour
function kpi(p, key, pos, measure, label, { note, valueColor, accent = C.brand, size = 30 } = {}) {
  const objects = {
    value: [{ properties: { fontSize: L(size), fontFamily: L(FONT.display), fontColor: valueColor ? colorM(valueColor) : col(C.ink), horizontalAlignment: L('left') }, selector: { id: 'default' } }],
    label: [{ properties: { show: L(true), text: L(label.toUpperCase()), fontSize: L(10), fontFamily: L(FONT.display), fontColor: col(C.ink2), position: L('aboveValue'), horizontalAlignment: L('left') }, selector: { id: 'default' } }],
    outline: [{ properties: { show: L(false) } }, { properties: { show: L(false) }, selector: { id: 'default' } }],
    accentBar: [{ properties: { show: L(true), position: L('Left'), width: L(3), color: col(accent) }, selector: { id: 'default' } }],
    layout: [{ properties: { alignment: L('left') }, selector: { id: 'default' } }],
    fillCustom: [{ properties: { show: L(false) } }, { properties: { show: L(false) }, selector: { id: 'default' } }],
  }
  if (note) {
    // Desktop only renders a reference label whose selector carries wildcard + series metadata + an id
    // (verified in Desktop 2.160); title/value styling targets the same selector.
    const ref = { ...wildcard(`_Measures.${measure}`), id: 'note' }
    const hideTitle = { show: L(false), titleContentType: L('custom'), titleText: L(' '), titleTransparency: L(100) }
    const valueStyle = { valueFontSize: L(10), valueFontColor: col(C.ink3), valueFontFamily: L(FONT.body) }
    objects.referenceLabel = [{ properties: { value: { expr: mfield(note) } }, selector: ref }]
    objects.referenceLabelTitle = [{ properties: hideTitle, selector: ref }, { properties: hideTitle, selector: { id: 'default' } }]
    objects.referenceLabelValue = [{ properties: valueStyle, selector: ref }, { properties: valueStyle, selector: { id: 'default' } }]
    objects.referenceLabelLayout = [{ properties: { position: L('below'), arrangement: L('rows'), style: L('sentence'), horizontalAlignment: L('left') } }]
  }
  add(p, key, pos, {
    visualType: 'cardVisual',
    query: { queryState: { Data: { projections: [M(measure)] } } },
    objects,
    visualContainerObjects: { ...chrome({ pad: 0, alt: `${label} KPI card` }), padding: [{ properties: { top: L(0), bottom: L(0), left: L(0), right: L(0) } }] },
  })
}

// Text-only card (dynamic text measure)
function textCard(p, key, pos, measure, { size = 13, color = C.ink, colorMeasure, label, font = FONT.display, bg = C.panel, border = true, transparent = false } = {}) {
  add(p, key, pos, {
    visualType: 'cardVisual',
    query: { queryState: { Data: { projections: [M(measure)] } } },
    objects: {
      value: [{ properties: { fontSize: L(size), fontFamily: L(font), fontColor: colorMeasure ? colorM(colorMeasure) : col(color), horizontalAlignment: L('left'), textWrap: L(true) }, selector: { id: 'default' } }],
      label: [{ properties: { show: L(!!label), ...(label ? { text: L(label.toUpperCase()), fontSize: L(9), fontFamily: L(FONT.display), fontColor: col(C.ink3), position: L('aboveValue'), horizontalAlignment: L('left') } : {}) }, selector: { id: 'default' } }],
      outline: [{ properties: { show: L(false) } }, { properties: { show: L(false) }, selector: { id: 'default' } }],
      fillCustom: [{ properties: { show: L(false) } }, { properties: { show: L(false) }, selector: { id: 'default' } }],
      layout: [{ properties: { alignment: L('left') }, selector: { id: 'default' } }],
    },
    visualContainerObjects: { ...chrome({ pad: 0, bg, border, transparent, alt: label || measure }), padding: [{ properties: { top: L(0), bottom: L(0), left: L(0), right: L(0) } }] },
  })
}

// Highlight tile: label + line name (value) + detail (reference label)
function highlight(p, key, pos, measure, detail, label, accent) {
  kpi(p, key, pos, measure, label, { note: detail, accent, size: 20 })
}

const axisFont = { labelColor: col(C.ink2), fontSize: L(10), fontFamily: L(FONT.body) }
function cartesianObjects({ legend = false, yTitle, gridlines = true, valueAxis = {} } = {}) {
  return {
    categoryAxis: [{ properties: { show: L(true), ...axisFont, showAxisTitle: L(false), gridlineShow: L(false) } }],
    valueAxis: [{ properties: { show: L(true), ...axisFont, showAxisTitle: L(!!yTitle), ...(yTitle ? { titleText: L(yTitle), titleColor: col(C.ink3), titleFontSize: L(10) } : {}), gridlineShow: L(gridlines), gridlineColor: col('#24242B'), gridlineThickness: L(1), ...valueAxis } }],
    legend: [{ properties: { show: L(legend), position: L('TopRight'), labelColor: col(C.ink2), fontSize: L(10), showTitle: L(false) } }],
  }
}

function lineChart(p, key, pos, title, subtitle, category, series, { alt, yTitle, percent } = {}) {
  const dp = series.map((s) => ({ properties: { fill: col(s.color) }, selector: { metadata: `_Measures.${s.m}` } }))
  const lineStyles = series.map((s) => ({ properties: { strokeWidth: L(s.dashed ? 1.5 : 2.5), lineStyle: L(s.dashed ? 'dashed' : 'solid'), showMarker: L(false) }, selector: { metadata: `_Measures.${s.m}` } }))
  add(p, key, pos, {
    visualType: 'lineChart',
    query: { queryState: { Category: { projections: [category] }, Y: { projections: series.map((s) => M(s.m, s.label)) } }, sortDefinition: sortBy(category.field, 'Ascending') },
    objects: { ...cartesianObjects({ legend: true, yTitle }), dataPoint: dp, lineStyles },
    visualContainerObjects: chrome({ title, subtitle, alt }),
  })
}

function barChart(p, key, pos, title, subtitle, category, series, { type = 'clusteredBarChart', alt, sortMeasure, labels = true, legend = false, colorMeasure, sortCategory } = {}) {
  const dp = colorMeasure
    ? [{ properties: { fill: colorM(colorMeasure) }, selector: wildcard() }]
    : series.length === 1
      ? [{ properties: { defaultColor: col(series[0].color) } }]
      : series.map((s) => ({ properties: { fill: col(s.color) }, selector: { metadata: `_Measures.${s.m}` } }))
  add(p, key, pos, {
    visualType: type,
    query: {
      queryState: { Category: { projections: [category] }, Y: { projections: series.map((s) => M(s.m, s.label)) } },
      sortDefinition: sortCategory ? sortBy(category.field, 'Ascending') : sortBy(mfield(sortMeasure || series[0].m), 'Descending'),
    },
    objects: {
      ...cartesianObjects({ legend, gridlines: false }),
      dataPoint: dp,
      labels: [{ properties: { show: L(labels), color: col(C.ink2), fontSize: L(9), labelDisplayUnits: L(0) } }],
    },
    visualContainerObjects: chrome({ title, subtitle, alt }),
  })
}

function comboChart(p, key, pos, title, subtitle, category, column, line, { alt, colorMeasure, columnColor } = {}) {
  add(p, key, pos, {
    visualType: 'lineClusteredColumnComboChart',
    query: {
      queryState: { Category: { projections: [category] }, Y: { projections: [M(column.m, column.label)] }, Y2: { projections: [M(line.m, line.label)] } },
      sortDefinition: sortBy(category.field, 'Ascending'),
    },
    objects: {
      ...cartesianObjects({ legend: true }),
      dataPoint: [
        colorMeasure ? { properties: { fill: colorM(colorMeasure) }, selector: wildcard() } : { properties: { fill: col(columnColor || C.violet) }, selector: { metadata: `_Measures.${column.m}` } },
        { properties: { fill: col(C.target) }, selector: { metadata: `_Measures.${line.m}` } },
      ],
      lineStyles: [{ properties: { strokeWidth: L(2), lineStyle: L('dashed'), showMarker: L(true), markerSize: L(4) }, selector: { metadata: `_Measures.${line.m}` } }],
      valueAxis: [{ properties: { show: L(true), ...axisFont, gridlineShow: L(true), gridlineColor: col('#24242B'), secShow: L(false), alignZeros: L(true) } }],
      labels: [{ properties: { show: L(false) } }],
    },
    visualContainerObjects: chrome({ title, subtitle, alt }),
  })
}

// Table: columns = [{p: projection, width?, color?: measure for font colour, bold?}]
function table(p, key, pos, title, subtitle, columns, { alt, sort, filters, fontSize = 11, rowPad = 4, headerSize = 10, tooltipPage } = {}) {
  const values = [{ properties: { fontColorPrimary: col(C.ink), backColorPrimary: col(C.panel), fontColorSecondary: col(C.ink), backColorSecondary: col('#15151A'), fontSize: L(fontSize), fontFamily: L(FONT.body), wordWrap: L(false) } }]
  for (const c of columns) if (c.color) values.push({ properties: { fontColor: colorM(c.color) }, selector: wildcard(c.p.queryRef) })
  const visual = {
    visualType: 'tableEx',
    query: { queryState: { Values: { projections: columns.map((c) => c.p) } }, ...(sort ? { sortDefinition: sort } : {}) },
    objects: {
      columnHeaders: [{ properties: { fontColor: col(C.ink3), backColor: col(C.panel), fontFamily: L(FONT.display), fontSize: L(headerSize), bold: L(false), columnAdjustment: L('growToFit'), autoSizeColumnWidth: L(true), wordWrap: L(false) } }],
      values,
      grid: [{ properties: { gridHorizontal: L(true), gridHorizontalColor: col('#202027'), gridHorizontalWeight: L(1), gridVertical: L(false), rowPadding: L(rowPad), outlineColor: col(C.edge), textSize: L(fontSize) } }],
      total: [{ properties: { totals: L(false) } }],
    },
    visualContainerObjects: {
      ...chrome({ title, subtitle, alt }),
      stylePreset: [{ properties: { name: L('None') } }],
      ...(tooltipPage ? { visualTooltip: [{ properties: { show: L(true), type: L('Canvas'), section: L(tooltipPage) } }] } : {}),
    },
  }
  // Fixed pixel widths for columns that declare one (stops wide text columns forcing a horizontal scrollbar)
  const widths = columns.filter((c) => c.width).map((c) => ({ properties: { value: L(c.width) }, selector: { metadata: c.p.queryRef } }))
  if (widths.length) {
    visual.objects.columnWidth = widths
    visual.objects.columnHeaders[0].properties.autoSizeColumnWidth = L(false)
  }
  if (filters) visual.filterConfig = undefined
  add(p, key, pos, visual, filters ? { filterConfig: { filters } } : {})
}

// Visual-level measure filter "measure = 1" / "measure > 0"
function measureFilter(id, measure, kind = 'eq1') {
  return {
    name: 'Filter' + hex('flt:' + id, 24),
    field: mfield(measure),
    type: 'Advanced',
    filter: {
      Version: 2,
      From: [{ Name: 'm', Entity: '_Measures', Type: 0 }],
      Where: [{
        Condition: {
          Comparison: {
            ComparisonKind: kind === 'eq1' ? 0 : 1,
            Left: { Measure: { Expression: { SourceRef: { Source: 'm' } }, Property: measure } },
            Right: { Literal: { Value: kind === 'eq1' ? '1L' : '0L' } },
          },
        },
      }],
    },
  }
}
function notBlankFilter(id, entity, column) {
  return {
    name: 'Filter' + hex('flt:' + id, 24),
    field: cfield(entity, column),
    type: 'Advanced',
    filter: {
      Version: 2,
      From: [{ Name: 'c', Entity: entity, Type: 0 }],
      Where: [{ Condition: { Not: { Expression: { Comparison: { ComparisonKind: 0, Left: { Column: { Expression: { SourceRef: { Source: 'c' } }, Property: column } }, Right: { Literal: { Value: 'null' } } } } } } }],
    },
  }
}

// ---------- header band shared by pages ----------
const HB = { titleY: 16, titleH: 90, rowY: 116, rowH: 48, navW: 290 }
// Date filter: top edge level with the title card (TC.y), bottom edge unchanged at y=160.
const slicerPos = () => ({ ...rect([9, 1, 13, 2]), y: TC.y, height: 160 - TC.y, abs: true })
const LOGO = { file: 'sm-logo.png', size: 76, gap: 18 }
// Title card: a framed panel holding the logo and the page title, set apart from the nav row below.
const TC = { y: 10, height: 98, pad: 14, bg: '#151122', border: '#3A2D5C' }
function titleCard(p, r) {
  add(p, 'title_card', { x: r.x, y: TC.y, width: r.width, height: TC.height, abs: true }, {
    visualType: 'shape',
    objects: {
      shape: [{ properties: { tileShape: L('rectangle') } }],
      fill: [{ properties: { show: L(false) } }],
      outline: [{ properties: { show: L(false) } }],
    },
    visualContainerObjects: {
      background: [{ properties: { show: L(true), color: col(TC.bg), transparency: L(0) } }],
      border: [{ properties: { show: L(true), color: col(TC.border), radius: L(14), width: L(1) } }],
      padding: [{ properties: { top: L(0), bottom: L(0), left: L(0), right: L(0) } }],
      dropShadow: [{ properties: { show: L(false) } }],
      visualHeader: [{ properties: { show: L(false) } }],
      title: [{ properties: { show: L(false) } }],
    },
  })
}
function logo(p, x) {
  // SM Analytics circle logo, left of the page title
  add(p, 'brand_logo', { x, y: TC.y + Math.round((TC.height - LOGO.size) / 2), width: LOGO.size, height: LOGO.size, abs: true }, {
    visualType: 'image',
    objects: {
      general: [{ properties: { imageUrl: { expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: LOGO.file } } } } }],
      imageScaling: [{ properties: { imageScalingType: L('Fit') } }],
    },
    visualContainerObjects: { ...chrome({ transparent: true, pad: 0, alt: 'SM Analytics & Web Development logo' }) },
  })
}
function header(p, title, sub) {
  const r = rect([1, 1, 9, 2])
  titleCard(p, r)
  logo(p, r.x + TC.pad)
  const tx = r.x + TC.pad + LOGO.size + LOGO.gap
  const ty = sub ? TC.y + 6 : TC.y + 18
  textbox(p, 'page_title', { x: tx, y: ty, width: r.x + r.width - TC.pad - tx, height: TC.height - (ty - TC.y) - 4, abs: true }, title, { size: 40, sub, subSize: 17 })
  brandBar(p)
}

// ===================================================================
// Pages
// ===================================================================
const P = {
  floor: page('shopfloor', 'Shopfloor'),
  dash: page('linedash', 'Line Quality Dashboard', { drill: true }),
  qm: page('lineqm', 'Line Quality Management', { drill: true }),
  cmp: page('compare', 'Line Comparison'),
  ovw: page('overview', 'Management Overview'),
  tip: page('tooltip', 'Line Tooltip', { tooltip: true }),
}
const NAV = [
  ['Shopfloor', P.floor],
  ['Line Comparison', P.cmp],
  ['Management Overview', P.ovw],
]
function navBar(p) {
  const s = slots({ x: CANVAS.m, y: HB.rowY, width: 3 * HB.navW + 2 * 12, height: HB.rowH, abs: true }, 3, 12).map((q) => ({ ...q, abs: true }))
  NAV.forEach(([label, target], i) => button(p, 'nav' + i, s[i], label, { type: 'PageNavigation', page: target.name }, { active: target === p, size: 15 }))
}
const lineCodeDrill = Col('Line', 'Line Code', 'Line')

// ---------- 1. Shopfloor ----------
{
  const p = P.floor
  header(p, 'Shopfloor Quality Status — 10 Production Lines', 'Plant North · Vehicle & Components  ·  drag to rotate · scroll to zoom · hover a line for KPIs · right-click to drill through')
  navBar(p)
  dateSlicer(p, slicerPos())
  // floor hero: scatter whose plot area is the isometric render; X/Y = projected line anchors (0..1)
  const floor = rect([1, 2, 10, 13])
  floor.y = 124
  floor.height = 1048 - 124
  // live 3D shopfloor: private custom visual (visual-shopfloor3d) running the web app's three.js scene
  add(p, 'floor_3d', floor, {
    visualType: VISUAL3D.guid,
    query: {
      queryState: {
        line: { projections: [Col('Line', 'Line Code', 'Line')] },
        ppm: { projections: [M('Defect Rate PPM')] },
        fpy: { projections: [M('FPY %')] },
        produced: { projections: [M('Produced')] },
        scrapRate: { projections: [M('Scrap Rate %')] },
        copq: { projections: [M('COPQ')] },
        complaints: { projections: [M('Customer Complaints')] },
        status: { projections: [M('Status Level')] },
      },
    },
    visualContainerObjects: {
      ...chrome({ pad: 0, bg: C.page, alt: 'Live 3D shopfloor with the 10 production lines. Drag to rotate, scroll or use the + and − buttons to zoom. Each line is coloured by its quality status (green within target, amber up to 25% above target, red critical). Hover a line for KPIs, click to focus and filter the page, right-click to drill through.' }),
      padding: [{ properties: { top: L(0), bottom: L(0), left: L(0), right: L(0) } }],
    },
  })
  // floor legend overlay (top-left of the hero)
  textbox(p, 'floor_legend', { x: 48, y: 140, width: 560, height: 44 }, '●  On target     ●  Requires attention     ●  Critical', { size: 12, font: FONT.display, color: C.ink2, sub: 'Marker colour = worst of PPM and scrap rate vs the line target (yellow ≤ 125 %).', subSize: 10 })
  // right rail
  const kr = rect([10, 2, 13, 6])
  kr.y = 124
  const cells = vsplit(kr, [1, 1], 12)
  const top = slots(cells[0], 2, 12)
  const bot = slots(cells[1], 2, 12)
  kpi(p, 'kpi_ppm', top[0], 'Defect Rate PPM', 'Plant defect rate (PPM)', { note: 'PPM Note', valueColor: 'PPM Color', accent: C.violet, size: 26 })
  kpi(p, 'kpi_fpy', top[1], 'FPY %', 'Plant FPY', { note: 'FPY Note', valueColor: 'FPY Color', accent: C.aqua, size: 26 })
  kpi(p, 'kpi_copq', bot[0], 'COPQ', 'COPQ', { note: 'COPQ Delta', accent: C.orange, size: 26 })
  kpi(p, 'kpi_critical', bot[1], 'Critical Lines', 'Critical lines', { note: 'Critical Note', accent: C.crit, size: 26 })
  const sl = rect([10, 6, 13, 12])
  table(p, 'status_table', { ...sl, y: sl.y, height: sl.height }, 'Line status board', 'PPM against each line target · hover a row for details, select it to drill through', [
    { p: Col('Line', 'Line Short', 'Line') },
    { p: Col('Line', 'Line Name', 'Area') },
    { p: M('Status Icon', 'Status'), color: 'Status Text Color' },
    { p: M('Defect Rate PPM', 'PPM'), color: 'PPM Color' },
    { p: M('Target PPM', 'Target') },
    { p: M('FPY %', 'FPY') },
  ], { sort: sortBy(cfield('Line', 'Line Short'), 'Ascending'), alt: 'Line status board: status, defect rate and FPY of every line against its target. Hover a row for the line detail tooltip.', rowPad: 6, tooltipPage: P.tip.name })
  const act = rect([10, 12, 13, 13])
  const ab = slots({ ...act, y: act.y + 6, height: 44 }, 2, 12)
  button(p, 'drill_dash', ab[0], 'Open line dashboard  ›', { type: 'Drillthrough', drill: P.dash.name, disabledTooltip: 'Select a line in the 3D view or a status-board row first' }, { primary: true })
  button(p, 'drill_qm', ab[1], 'Quality management  ›', { type: 'Drillthrough', drill: P.qm.name, disabledTooltip: 'Select a line in the 3D view or a status-board row first' }, { primary: true })
}

// ---------- 2. Line Quality Dashboard (drillthrough) ----------
{
  const p = P.dash
  header(p, 'Line Quality Performance', null)
  textCard(p, 'line_title', { x: CANVAS.m + 200 + 24, y: HB.rowY - 6, width: rect([9, 1, 13, 2]).x - 24 - (CANVAS.m + 200 + 24), height: 34, abs: true }, 'Line Title', { size: 20, transparent: true, border: false })
  textCard(p, 'line_status', { x: CANVAS.m + 200 + 24, y: HB.rowY + 28, width: rect([9, 1, 13, 2]).x - 24 - (CANVAS.m + 200 + 24), height: 30, abs: true }, 'Status Badge', { size: 15, colorMeasure: 'Status Text Color', transparent: true, border: false })
  const nb = [{ x: CANVAS.m, y: HB.rowY, width: 200, height: HB.rowH, abs: true }]
  button(p, 'back', nb[0], '‹  Back', { type: 'Back' }, { primary: true, size: 15 })
  dateSlicer(p, slicerPos())
  const k = rect([1, 2, 13, 4])
  k.y = 124
  k.height = 126
  const s = slots(k, 8, 16)
  kpi(p, 'k_vol', s[0], 'Produced', 'Production volume', { note: 'Produced Note', accent: C.brand })
  kpi(p, 'k_def', s[1], 'Defective Units', 'Total defects', { note: 'Defects Note', accent: C.violet })
  kpi(p, 'k_ppm', s[2], 'Defect Rate PPM', 'Defect rate (PPM)', { note: 'PPM Note', valueColor: 'PPM Color', accent: C.violet })
  kpi(p, 'k_scrap', s[3], 'Scrap Rate %', 'Scrap rate', { note: 'Scrap Note', valueColor: 'Scrap Color', accent: C.orange })
  kpi(p, 'k_rework', s[4], 'Rework Rate %', 'Rework rate', { note: 'Rework Note', valueColor: 'Rework Color', accent: C.violet })
  kpi(p, 'k_fpy', s[5], 'FPY %', 'First pass yield', { note: 'FPY Note', valueColor: 'FPY Color', accent: C.aqua })
  kpi(p, 'k_copq', s[6], 'COPQ', 'COPQ', { note: 'COPQ Note', valueColor: 'COPQ Color', accent: C.orange })
  kpi(p, 'k_cc', s[7], 'Customer Complaints', 'Customer complaints', { note: 'Complaints Note', accent: C.aqua })
  const shift = (r, dy) => ({ ...r, y: r.y + dy, height: r.height - dy })
  lineChart(p, 'ppm_trend', shift(rect([1, 4, 7, 7]), 12), 'Defect rate vs target', 'Daily defective units per million produced', Col('Date', 'Date'), [
    { m: 'Defect Rate PPM', label: 'Defect rate (PPM)', color: C.violet },
    { m: 'Target PPM', label: 'Target', color: C.target, dashed: true },
  ], { alt: 'Line chart of the daily defect rate in PPM against the line target.' })
  lineChart(p, 'fpy_trend', shift(rect([7, 4, 13, 7]), 12), 'First pass yield vs target', 'Daily share of units passing first inspection', Col('Date', 'Date'), [
    { m: 'FPY %', label: 'FPY', color: C.aqua },
    { m: 'Target FPY %', label: 'Target', color: C.target, dashed: true },
  ], { alt: 'Line chart of daily first pass yield against the line target.' })
  barChart(p, 'cat', rect([1, 7, 5, 10]), 'Defects by category', 'Defect occurrences', Col('Category', 'Category Short', 'Category'), [{ m: 'Defect Occurrences', label: 'Occurrences', color: C.violet }], { alt: 'Bar chart of defect occurrences by defect category, largest first.' })
  barChart(p, 'scrap_rework', rect([5, 7, 9, 10]), 'Scrap vs rework by category', 'Defective units by disposition', Col('Category', 'Category Short', 'Category'), [
    { m: 'Scrap Units', label: 'Scrap', color: C.orange },
    { m: 'Rework Units', label: 'Rework', color: C.violet },
  ], { type: 'barChart', legend: true, sortMeasure: 'Scrap Units', labels: false, alt: 'Stacked bar chart of scrapped and reworked units by defect category.' })
  barChart(p, 'shift', rect([9, 7, 13, 10]), 'Defect rate by shift', 'PPM · A 06–14 · B 14–22 · C 22–06', Col('Shift', 'Shift'), [{ m: 'Defect Rate PPM', label: 'Defect rate (PPM)', color: C.violet }], { type: 'clusteredColumnChart', sortCategory: true, alt: 'Column chart of the defect rate per shift.' })
  barChart(p, 'ws', rect([1, 10, 7, 13]), 'Defects by workstation', 'Where defects originate (occurrences)', Col('Issue', 'Workstation'), [{ m: 'Defect Occurrences', label: 'Occurrences', color: C.violet }], { alt: 'Bar chart of defect occurrences by workstation, largest first.' })
  table(p, 'targets', rect([7, 10, 13, 13]), 'Target vs actual', 'Quality targets for this line', [
    { p: Col('TargetMetric', 'Metric', 'Metric') },
    { p: M('Target Actual', 'Actual') },
    { p: M('Target Value', 'Target') },
    { p: M('Target Gap', 'Gap') },
    { p: M('Target Met Icon', 'Result'), color: 'Target Met Color' },
  ], { sort: sortBy(cfield('TargetMetric', 'Metric'), 'Ascending'), alt: 'Table of five quality targets with actual value, target, gap and met or missed.', fontSize: 12, rowPad: 8 })
}

// ---------- 3. Line Quality Management (drillthrough) ----------
{
  const p = P.qm
  header(p, 'Corrective Actions, 8D & Repeat Defects', null)
  textCard(p, 'line_title', { x: CANVAS.m + 200 + 24, y: HB.rowY - 6, width: rect([9, 1, 13, 2]).x - 24 - (CANVAS.m + 200 + 24), height: 34, abs: true }, 'Line Title', { size: 20, transparent: true, border: false })
  textCard(p, 'line_status', { x: CANVAS.m + 200 + 24, y: HB.rowY + 28, width: rect([9, 1, 13, 2]).x - 24 - (CANVAS.m + 200 + 24), height: 30, abs: true }, 'Status Badge', { size: 15, colorMeasure: 'Status Text Color', transparent: true, border: false })
  const nb = [{ x: CANVAS.m, y: HB.rowY, width: 200, height: HB.rowH, abs: true }]
  button(p, 'back', nb[0], '‹  Back', { type: 'Back' }, { primary: true, size: 15 })
  dateSlicer(p, slicerPos())
  const k = rect([1, 2, 13, 4])
  k.y = 124
  k.height = 126
  const s = slots(k, 6, 16)
  kpi(p, 't_8d', s[0], 'Open 8D', 'Open 8D reports', { accent: C.brand })
  kpi(p, 't_ca', s[1], 'Open CAs', 'Open corrective actions', { note: 'Open CA Note', accent: C.warn })
  kpi(p, 't_od', s[2], 'Overdue CAs', 'Overdue actions', { accent: C.crit })
  kpi(p, 't_rep', s[3], 'Repeat Defects', 'Repeat defects', { note: 'Repeat Note', accent: C.orange })
  kpi(p, 't_sup', s[4], 'Supplier Share %', 'Supplier-related share', { note: 'Supplier Note', accent: C.violet })
  kpi(p, 't_ext', s[5], 'Customer PPM', 'Customer PPM (external)', { note: 'External Note', accent: C.aqua })
  const shift = (r, dy) => ({ ...r, y: r.y + dy, height: r.height - dy })
  table(p, 'issues', shift(rect([1, 4, 8, 9]), 12), 'Top recurring issues', 'Occurrences, share and recurrence in the period · ↻ repeat after CA closure · ⚑ supplier', [
    { p: Col('Issue', 'Description', 'Issue') },
    { p: Col('Category', 'Category Short', 'Category') },
    { p: Col('Issue', 'Workstation Code', 'Station') },
    { p: M('Defect Occurrences', 'Occ.') },
    { p: M('Occurrence Share %', 'Share') },
    { p: M('Presence %', 'Days seen') },
    { p: M('Issue Flags', 'Flags') },
  ], { sort: sortBy(mfield('Defect Occurrences')), alt: 'Table of recurring issues ranked by occurrences with category, workstation, share and repeat or supplier flags.' })
  barChart(p, 'supplier', shift(rect([8, 4, 13, 9]), 12), 'Supplier defects', 'Occurrences attributed to suppliers', Col('Issue', 'Supplier'), [{ m: 'Defect Occurrences', label: 'Occurrences', color: C.orange }], { alt: 'Bar chart of supplier-related defect occurrences by supplier.' })
  P.qm.visuals.at(-1).filterConfig = { filters: [notBlankFilter('qm-supplier', 'Issue', 'Supplier')] }
  table(p, 'ca', rect([1, 9, 8, 13]), 'Corrective actions', 'Open and overdue actions plus actions closed in the period · state as of period end', [
    { p: Col('CorrectiveActions', 'CA ID', 'CA') },
    { p: Col('Issue', 'Description', 'Issue') },
    { p: Col('CorrectiveActions', 'Owner') },
    { p: Col('CorrectiveActions', 'Due Date', 'Due') },
    { p: M('8D Step', '8D') },
    { p: M('CA State', 'State'), color: 'CA State Color' },
  ], { sort: sortBy(cfield('CorrectiveActions', 'Due Date'), 'Ascending'), filters: [measureFilter('qm-ca', 'CA Visible')], alt: 'Table of corrective actions with owner, due date and state.' })
  // 8D step column needs the CA's 8D: show EightD step through CA's 8D id is not related; use the CA's own state instead
  P.qm.visuals.at(-1).visual.query.queryState.Values.projections.splice(4, 1)
  table(p, 'complaints', rect([8, 9, 13, 13]), 'Customer complaints (external failures)', 'Each complaint opens an 8D report', [
    { p: Col('Complaints', 'Complaint ID', 'Complaint') },
    { p: Col('Complaints', 'Date') },
    { p: Col('Complaints', 'Customer') },
    { p: Col('Complaints', 'Qty') },
    { p: Col('Complaints', 'Cost') },
    { p: Col('Complaints', '8D ID', '8D') },
  ], { sort: sortBy(cfield('Complaints', 'Date'), 'Descending'), alt: 'Table of customer complaints with date, customer, quantity, cost and 8D reference.' })
}

// ---------- 4. Line Comparison ----------
{
  const p = P.cmp
  header(p, 'Line Benchmark — Defect Rate, Yield & COPQ vs Target', 'Every line against its own targets · right-click a line to drill through')
  navBar(p)
  dateSlicer(p, slicerPos())
  const k = rect([1, 2, 13, 4])
  k.y = 124
  k.height = 126
  const s = slots(k, 5, 16)
  highlight(p, 'hl_best', s[0], 'Best Line', 'Best Line Detail', 'Best performing line', C.ok)
  highlight(p, 'hl_worst', s[1], 'Worst Line', 'Worst Line Detail', 'Worst performing line', C.crit)
  highlight(p, 'hl_copq', s[2], 'Highest COPQ Line', 'Highest COPQ Line Detail', 'Highest COPQ', C.orange)
  highlight(p, 'hl_ppm', s[3], 'Highest PPM Line', 'Highest PPM Line Detail', 'Highest defect rate', C.violet)
  highlight(p, 'hl_att', s[4], 'Attention Line', 'Attention Line Detail', 'Needs immediate attention', C.warn)
  const shift = (r, dy) => ({ ...r, y: r.y + dy, height: r.height - dy })
  comboChart(p, 'ppm_vs', shift(rect([1, 4, 7, 8]), 12), 'Defect rate vs target', 'Columns coloured by status · dashed line = line target (PPM)', Col('Line', 'Line Short', 'Line'), { m: 'Defect Rate PPM', label: 'Defect rate (PPM)' }, { m: 'Target PPM', label: 'Target' }, { colorMeasure: 'Status Color', alt: 'Column chart of each line defect rate coloured by status with its PPM target as a dashed line.' })
  comboChart(p, 'fpy_vs', shift(rect([7, 4, 13, 8]), 12), 'First pass yield vs target', 'FPY per line · dashed line = target', Col('Line', 'Line Short', 'Line'), { m: 'FPY %', label: 'FPY' }, { m: 'Target FPY %', label: 'Target' }, { columnColor: C.aqua, alt: 'Column chart of FPY per line with the FPY target as a dashed line.' })
  // FPY axis zoom so differences are visible
  P.cmp.visuals.at(-1).visual.objects.valueAxis = [{ properties: { show: L(true), ...axisFont, gridlineShow: L(true), gridlineColor: col('#24242B'), start: L(0.96), end: L(1), secShow: L(false), alignZeros: L(true) } }]
  barChart(p, 'copq', rect([1, 8, 6, 13]), 'COPQ composition by line', 'Scrap · rework · external failure (€)', Col('Line', 'Line Short', 'Line'), [
    { m: 'Scrap Cost', label: 'Scrap', color: C.orange },
    { m: 'Rework Cost', label: 'Rework', color: C.violet },
    { m: 'External Cost', label: 'External', color: C.aqua },
  ], { type: 'columnChart', legend: true, labels: false, sortCategory: true, alt: 'Stacked column chart of COPQ per line split into scrap, rework and external failure cost.' })
  table(p, 'matrix', rect([6, 8, 13, 13]), 'Line performance matrix', 'Performance index = mean actual/target ratio (lower is better) · Δ PPM vs prior period', [
    { p: Col('Line', 'Line Short', 'Line') },
    { p: Col('Line', 'Line Name', 'Area') },
    { p: M('Status Icon', 'Status'), color: 'Status Text Color' },
    { p: M('Defect Rate PPM', 'PPM'), color: 'PPM Color' },
    { p: M('FPY %', 'FPY'), color: 'FPY Color' },
    { p: M('Scrap Rate %', 'Scrap'), color: 'Scrap Color' },
    { p: M('Rework Rate %', 'Rework'), color: 'Rework Color' },
    { p: M('COPQ', 'COPQ') },
    { p: M('Targets Met Text', 'Targets') },
    { p: M('Performance Index', 'Index') },
    { p: M('PPM Change %', 'Δ PPM') },
  ], { sort: sortBy(cfield('Line', 'Line Short'), 'Ascending'), alt: 'Table comparing all lines on status, PPM, FPY, scrap, rework, COPQ, targets met, performance index and PPM change.' })
}

// ---------- 5. Management Overview ----------
{
  const p = P.ovw
  header(p, 'Plant Quality at a Glance — Where Management Must Act', 'Quality Management Insights are generated from the data for the selected period')
  navBar(p)
  dateSlicer(p, slicerPos())
  const k = rect([1, 2, 13, 4])
  k.y = 124
  k.height = 126
  const s = slots(k, 8, 16)
  kpi(p, 'o_vol', s[0], 'Produced', 'Production volume', { note: 'Produced Note', accent: C.brand, size: 26 })
  kpi(p, 'o_def', s[1], 'Defective Units', 'Total defects', { note: 'Defects Delta', accent: C.violet, size: 26 })
  kpi(p, 'o_fpy', s[2], 'FPY %', 'Plant FPY', { note: 'FPY Note', valueColor: 'FPY Color', accent: C.aqua, size: 26 })
  kpi(p, 'o_scrap', s[3], 'Scrap Cost', 'Scrap cost', { note: 'Scrap Cost Note', accent: C.orange, size: 26 })
  kpi(p, 'o_rework', s[4], 'Rework Cost', 'Rework cost', { note: 'Rework Cost Note', accent: C.violet, size: 26 })
  kpi(p, 'o_copq', s[5], 'COPQ', 'Total COPQ', { note: 'COPQ Delta', accent: C.orange, size: 26 })
  kpi(p, 'o_ca', s[6], 'Open CAs', 'Open corrective actions', { note: 'Open CA Note', accent: C.warn, size: 26 })
  kpi(p, 'o_crit', s[7], 'Critical Lines', 'Critical lines', { note: 'Critical Note', accent: C.crit, size: 26 })
  const shift = (r, dy) => ({ ...r, y: r.y + dy, height: r.height - dy })
  table(p, 'insights', shift(rect([1, 4, 7, 10]), 12), 'QUALITY MANAGEMENT INSIGHTS', 'Ranked by severity · recalculated for every filter', [
    { p: Col('InsightSlot', 'Slot', '#'), width: 36 },
    { p: M('Insight Badge', 'Severity'), color: 'Insight Color', width: 118 },
    { p: M('Insight Text', 'Insight'), width: 690 },
  ], { sort: sortBy(cfield('InsightSlot', 'Slot'), 'Ascending'), alt: 'List of rule-based quality management insights ranked by severity.', fontSize: 12, rowPad: 9 })
  P.ovw.visuals.at(-1).visual.objects.values[0].properties.wordWrap = L(true)
  lineChart(p, 'trend', shift(rect([7, 4, 13, 7]), 12), 'Plant defect rate vs target', 'Weekly PPM against the volume-weighted target', Col('Date', 'Week Start', 'Week'), [
    { m: 'Defect Rate PPM', label: 'Defect rate (PPM)', color: C.violet },
    { m: 'Target PPM', label: 'Target', color: C.target, dashed: true },
  ], { alt: 'Weekly plant defect rate in PPM against the volume-weighted target.' })
  barChart(p, 'catcost', rect([7, 7, 13, 10]), 'Internal failure cost by defect category', 'Scrap + rework cost (€)', Col('Category', 'Category Short', 'Category'), [
    { m: 'Scrap Cost', label: 'Scrap', color: C.orange },
    { m: 'Rework Cost', label: 'Rework', color: C.violet },
  ], { type: 'barChart', legend: true, labels: false, sortMeasure: 'Internal Failure Cost', alt: 'Stacked bar chart of scrap and rework cost by defect category.' })
  // sort by total internal cost requires the measure in the query: add as tooltip
  P.ovw.visuals.at(-1).visual.query.queryState.Tooltips = { projections: [M('Internal Failure Cost', 'Internal failure cost')] }
  table(p, 'grid', rect([1, 10, 7, 13]), 'Line status', 'Right-click a line to drill through', [
    { p: Col('Line', 'Line Short', 'Line') },
    { p: Col('Line', 'Line Name', 'Area') },
    { p: M('Status Icon', 'Status'), color: 'Status Text Color' },
    { p: M('Defect Rate PPM', 'PPM'), color: 'PPM Color' },
    { p: M('FPY %', 'FPY'), color: 'FPY Color' },
    { p: M('COPQ', 'COPQ') },
    { p: M('Attention Score', 'Attention') },
  ], { sort: sortBy(cfield('Line', 'Line Short'), 'Ascending'), alt: 'Status grid of all lines with PPM, FPY, COPQ and attention score.', fontSize: 10, rowPad: 1, headerSize: 9 })
  table(p, 'overdue', rect([7, 10, 13, 13]), 'Escalation list — overdue corrective actions', 'As of the end of the selected period', [
    { p: Col('CorrectiveActions', 'CA ID', 'CA') },
    { p: Col('CorrectiveActions', 'Line ID', 'Line') },
    { p: Col('Issue', 'Description', 'Issue') },
    { p: Col('CorrectiveActions', 'Owner') },
    { p: M('Days Overdue', 'Days overdue'), color: 'CA State Color' },
  ], { sort: sortBy(mfield('Days Overdue')), filters: [measureFilter('ovw-overdue', 'Days Overdue', 'gt0')], alt: 'Table of overdue corrective actions with line, owner and days overdue.', fontSize: 10, rowPad: 2 })
}

// ---------- 6. Tooltip page ----------
{
  const p = P.tip
  const W = 320
  textCard(p, 'tt_title', { x: 8, y: 6, width: W - 16, height: 34 }, 'Line Title', { size: 11, transparent: true, border: false })
  textCard(p, 'tt_status', { x: 8, y: 38, width: W - 16, height: 26 }, 'Status Badge', { size: 11, colorMeasure: 'Status Text Color', transparent: true, border: false })
  const tiles = [
    ['tt_ppm', 'Defect Rate PPM', 'PPM', 'PPM Color', 'PPM Note'],
    ['tt_fpy', 'FPY %', 'FPY', 'FPY Color', null],
    ['tt_scrap', 'Scrap Rate %', 'Scrap rate', 'Scrap Color', null],
    ['tt_copq', 'COPQ', 'COPQ', 'COPQ Color', null],
  ]
  tiles.forEach(([key, m, label, color], i) => {
    const x = 8 + (i % 2) * ((W - 24) / 2 + 8)
    const y = 72 + Math.floor(i / 2) * 82
    kpi(p, key, { x: Math.round(x), y, width: Math.round((W - 24) / 2), height: 74 }, m, label, { valueColor: color, accent: [C.violet, C.aqua, C.orange, C.orange][i], size: 18 })
  })
}

// ===================================================================
// Write report
// ===================================================================
// theme
const THEME_NAME = 'SMAnalyticsDark'
const themeFile = `${THEME_NAME}-${hex('theme-v1', 8)}.json`
const theme = {
  name: themeFile,
  dataColors: [C.violet, C.orange, C.aqua, '#5C8DF6', '#E0A458', '#C267C4', '#7FB7A4', '#B4B4BE'],
  good: C.ok, neutral: C.warn, bad: C.crit,
  maximum: C.brand, center: C.warn, minimum: '#2A2440', null: '#3A3A44',
  foreground: C.ink, foregroundNeutralSecondary: C.ink2, foregroundNeutralTertiary: C.ink3,
  background: C.panel, backgroundLight: C.panel2, backgroundNeutral: C.edge, tableAccent: C.brand,
  textClasses: {
    callout: { fontSize: 28, fontFace: FONT.display, color: C.ink },
    title: { fontSize: 13, fontFace: FONT.semi, color: C.ink },
    header: { fontSize: 12, fontFace: FONT.semi, color: C.ink },
    label: { fontSize: 10, fontFace: FONT.body, color: C.ink2 },
  },
  visualStyles: {
    '*': {
      '*': {
        background: [{ show: true, color: { solid: { color: C.panel } }, transparency: 0 }],
        border: [{ show: true, color: { solid: { color: C.edge } }, radius: 10 }],
        visualHeader: [{ show: false }],
        title: [{ fontColor: { solid: { color: C.ink } } }],
      },
    },
    page: { '*': { background: [{ color: { solid: { color: C.page } }, transparency: 0 }], outspace: [{ color: { solid: { color: C.page } } }] } },
  },
}
// ---------- private custom visual: SM Shopfloor 3D ----------
{
  const pkg = path.join(VIS_DIR, 'dist', `${VISUAL3D.guid}.${VISUAL3D.version}.pbiviz`)
  if (!fs.existsSync(pkg)) throw new Error('Package the 3D visual first: cd visual-shopfloor3d && npm run package')
  const cvRoot = path.join(REPORT, 'CustomVisuals')
  fs.rmSync(cvRoot, { recursive: true, force: true })
  const dest = path.join(cvRoot, VISUAL3D.guid)
  fs.mkdirSync(dest, { recursive: true })
  const zip = path.join(dest, '_pkg.zip')
  fs.copyFileSync(pkg, zip)
  execFileSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${dest}' -Force`])
  fs.rmSync(zip)
}
fs.mkdirSync(RES, { recursive: true })
for (const f of fs.readdirSync(RES)) if (f.startsWith(THEME_NAME)) fs.rmSync(path.join(RES, f))
fs.writeFileSync(path.join(RES, themeFile), JSON.stringify(theme, null, 2))
for (const f of ['shopfloor-3d.png']) if (fs.existsSync(path.join(RES, f))) fs.rmSync(path.join(RES, f))
fs.copyFileSync(path.join(root, 'assets', LOGO.file), path.join(RES, LOGO.file))

const reportPath = path.join(DEF, 'report.json')
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
report.themeCollection.customTheme = { name: themeFile, reportVersionAtImport: report.themeCollection.baseTheme.reportVersionAtImport, type: 'RegisteredResources' }
report.resourcePackages = report.resourcePackages.filter((r) => r.name !== 'RegisteredResources')
report.resourcePackages.push({ name: 'RegisteredResources', type: 'RegisteredResources', items: [{ name: themeFile, path: themeFile, type: 'CustomTheme' }, { name: LOGO.file, path: LOGO.file, type: 'Image' }] })
report.resourcePackages = report.resourcePackages.filter((r) => r.type !== 'CustomVisual')
report.resourcePackages.push({ name: VISUAL3D.guid, type: 'CustomVisual', items: [{ name: VISUAL3D.guid + '.pbiviz.json', path: VISUAL3D.guid + '.pbiviz.json', type: 'CustomVisualMetadata' }] })
report.settings = { ...report.settings, hideVisualContainerHeader: true }
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))

// pages
const pagesDir = path.join(DEF, 'pages')
fs.rmSync(pagesDir, { recursive: true, force: true })
fs.mkdirSync(pagesDir, { recursive: true })
for (const p of pages) {
  const dir = path.join(pagesDir, p.name)
  fs.mkdirSync(path.join(dir, 'visuals'), { recursive: true })
  const pj = {
    $schema: SCHEMA.page,
    name: p.name,
    displayName: p.displayName,
    displayOption: p.tooltip ? 'ActualSize' : 'FitToPage',
    height: p.tooltip ? 240 : 1080,
    width: p.tooltip ? 320 : 1920,
    objects: {
      background: [{ properties: { color: col(p.tooltip ? C.panel : C.page), transparency: L(0) } }],
      outspace: [{ properties: { color: col(C.page) } }],
    },
  }
  if (p.tooltip) {
    pj.pageBinding = { name: hex('binding:' + p.key, 20), type: 'Tooltip', parameters: [] }
    pj.type = 'Tooltip' // page-level flag = Desktop's "Allow use as tooltip"
  }
  if (p.drill) {
    const fname = 'Filter' + hex('drill:' + p.key, 24)
    pj.filterConfig = { filters: [{ name: fname, field: cfield('Line', 'Line Code'), type: 'Categorical', howCreated: 'Drillthrough' }] }
    pj.pageBinding = { name: hex('binding:' + p.key, 20), type: 'Drillthrough', parameters: [{ name: 'Param_' + fname, boundFilter: fname, fieldExpr: cfield('Line', 'Line Code') }] }
  }
  if (p.drill || p.tooltip) pj.visibility = 'HiddenInViewMode'
  fs.writeFileSync(path.join(dir, 'page.json'), JSON.stringify(pj, null, 2))
  for (const v of p.visuals) {
    fs.mkdirSync(path.join(dir, 'visuals', v.name), { recursive: true })
    fs.writeFileSync(path.join(dir, 'visuals', v.name, 'visual.json'), JSON.stringify(v, null, 2))
  }
}
fs.writeFileSync(path.join(pagesDir, 'pages.json'), JSON.stringify({ $schema: SCHEMA.pages, pageOrder: pages.map((p) => p.name), activePageName: P.floor.name }, null, 2))
console.log(pages.map((p) => `${p.displayName}: ${p.visuals.length} visuals (${p.name})`).join('\n'))
