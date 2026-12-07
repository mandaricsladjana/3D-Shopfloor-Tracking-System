import { useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { byCategory, byShift, byWorkstation, timeSeries, targetChecks } from '../../data/metrics'
import { fpyTarget } from '../../data/config'
import { fmtDay } from '../../data/dates'
import { fmtInt, fmtPct, fmtPpm, fmtEur, fmtCompact, fmtBy } from '../../utils/format'
import { Card, ChartTooltip, Legend, Segmented, CHART } from '../ui'

const axisProps = { stroke: CHART.axis, tick: CHART.tick, tickLine: false }
const cursorFill = { fill: 'rgba(255,255,255,0.04)' }

export function TrendCharts({ recs, complaints, line, range }) {
  const [gran, setGran] = useState(() => (range && range.start < range.end && daysBetween(range) > 45 ? 'week' : 'day'))
  const series = useMemo(() => timeSeries(recs, complaints, gran), [recs, complaints, gran])
  const fmtX = (v) => (gran === 'week' ? v : fmtDay(v))
  const label = (l, p) => (gran === 'week' ? `Week ${p.label} (from ${fmtDay(p.key)})` : fmtDay(l))
  const ppmTarget = line?.targets.ppm
  const fpyT = line ? fpyTarget(line) : null
  const fpyMin = Math.min(...series.map((s) => s.fpy), fpyT ?? 100)
  const toggle = <Segmented options={[{ id: 'day', label: 'Daily' }, { id: 'week', label: 'Weekly' }]} value={gran} onChange={setGran} />
  return (
    <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
      <Card title="Defect rate trend" subtitle={`Defective units per million produced${ppmTarget ? ` · target ${fmtPpm(ppmTarget)} PPM` : ''}`} right={toggle}>
        <Legend items={[{ label: 'Defect rate (PPM)', color: CHART.s1, line: true }, ...(ppmTarget ? [{ label: 'Target', color: CHART.target, line: true, dashed: true }] : [])]} />
        <ResponsiveContainer width="100%" height={210}>
          <AreaChart data={series} margin={{ top: 12, right: 8, bottom: 0, left: -6 }}>
            <defs>
              <linearGradient id="g-ppm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.s1} stopOpacity={0.28} />
                <stop offset="100%" stopColor={CHART.s1} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="key" tickFormatter={fmtX} {...axisProps} minTickGap={28} />
            <YAxis {...axisProps} axisLine={false} tickFormatter={fmtCompact} width={48} />
            <Tooltip
              cursor={{ stroke: '#5b5b66', strokeDasharray: '3 3' }}
              content={<ChartTooltip labelFormatter={label} rows={(p) => [
                { name: 'Defect rate', value: `${fmtPpm(p.ppm)} PPM`, color: CHART.s1 },
                { name: 'Defective units', value: fmtInt(p.defective) },
                { name: 'Produced', value: fmtInt(p.produced) },
                ...(ppmTarget ? [{ name: 'Target', value: `${fmtPpm(ppmTarget)} PPM` }] : []),
              ]} />}
            />
            {ppmTarget && <ReferenceLine y={ppmTarget} stroke={CHART.target} strokeDasharray="5 4" strokeOpacity={0.7} />}
            <Area type="monotone" dataKey="ppm" stroke={CHART.s1} strokeWidth={2} fill="url(#g-ppm)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#121216' }} />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
      <Card title="First pass yield trend" subtitle={`Units passing first inspection${fpyT ? ` · target ${fmtPct(fpyT, 2)}` : ''}`}>
        <Legend items={[{ label: 'FPY %', color: CHART.s3, line: true }, ...(fpyT ? [{ label: 'Target', color: CHART.target, line: true, dashed: true }] : [])]} />
        <ResponsiveContainer width="100%" height={210}>
          <AreaChart data={series} margin={{ top: 12, right: 8, bottom: 0, left: -6 }}>
            <defs>
              <linearGradient id="g-fpy" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.s3} stopOpacity={0.22} />
                <stop offset="100%" stopColor={CHART.s3} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="key" tickFormatter={fmtX} {...axisProps} minTickGap={28} />
            <YAxis {...axisProps} axisLine={false} domain={[Math.floor((fpyMin - 0.3) * 2) / 2, 100]} tickFormatter={(v) => `${v.toFixed(1)}%`} width={52} />
            <Tooltip
              cursor={{ stroke: '#5b5b66', strokeDasharray: '3 3' }}
              content={<ChartTooltip labelFormatter={label} rows={(p) => [
                { name: 'FPY', value: fmtPct(p.fpy, 2), color: CHART.s3 },
                { name: 'Passed first time', value: fmtInt(p.passed) },
                { name: 'Inspected', value: fmtInt(p.produced) },
                ...(fpyT ? [{ name: 'Target', value: fmtPct(fpyT, 2) }] : []),
              ]} />}
            />
            {fpyT && <ReferenceLine y={fpyT} stroke={CHART.target} strokeDasharray="5 4" strokeOpacity={0.7} />}
            <Area type="monotone" dataKey="fpy" stroke={CHART.s3} strokeWidth={2} fill="url(#g-fpy)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#121216' }} baseValue="dataMin" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
    </div>
  )
}
const daysBetween = (r) => (new Date(r.end) - new Date(r.start)) / 864e5 + 1

export function CategoryChart({ recs }) {
  const data = useMemo(() => byCategory(recs).filter((c) => c.occurrences > 0), [recs])
  const total = data.reduce((a, c) => a + c.occurrences, 0)
  return (
    <Card title="Defects by category" subtitle={`${fmtInt(total)} defect occurrences · automotive defect taxonomy`}>
      <ResponsiveContainer width="100%" height={Math.max(150, data.length * 34)}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, bottom: 0, left: 0 }} barCategoryGap={7}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" width={150} {...axisProps} axisLine={false} tick={{ ...CHART.tick, fill: '#b5b5c0' }} />
          <Tooltip cursor={cursorFill} content={<ChartTooltip rows={(p) => [
            { name: 'Occurrences', value: fmtInt(p.occurrences), color: CHART.s1 },
            { name: 'Share', value: fmtPct((p.occurrences / total) * 100) },
            { name: 'Scrapped units', value: fmtInt(p.scrap) },
            { name: 'Reworked units', value: fmtInt(p.rework) },
            { name: 'Cost', value: fmtEur(p.scrapCost + p.reworkCost) },
          ]} />} />
          <Bar dataKey="occurrences" fill={CHART.s1} radius={[0, 4, 4, 0]} maxBarSize={20}>
            <LabelList dataKey="occurrences" position="right" formatter={(v) => `${fmtInt(v)} · ${fmtPct((v / total) * 100, 1)}`} style={{ fill: '#a3a3ad', fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}

export function ScrapReworkChart({ recs }) {
  const data = useMemo(() => byCategory(recs).filter((c) => c.scrap + c.rework > 0).sort((a, b) => b.scrap + b.rework - (a.scrap + a.rework)), [recs])
  const tS = data.reduce((a, c) => a + c.scrap, 0)
  const tR = data.reduce((a, c) => a + c.rework, 0)
  const cS = data.reduce((a, c) => a + c.scrapCost, 0)
  const cR = data.reduce((a, c) => a + c.reworkCost, 0)
  return (
    <Card title="Scrap & rework distribution" subtitle="Disposition of defective units by primary defect category">
      <div className="mb-2 grid grid-cols-2 gap-2">
        <Mini label="Scrapped" value={`${fmtInt(tS)} units`} sub={`${fmtEur(cS)} · ${fmtPct((tS / (tS + tR || 1)) * 100)} of defective`} color={CHART.s2} />
        <Mini label="Reworked" value={`${fmtInt(tR)} units`} sub={`${fmtEur(cR)} · ${fmtPct((tR / (tS + tR || 1)) * 100)} of defective`} color={CHART.s1} />
      </div>
      <Legend items={[{ label: 'Scrap', color: CHART.s2 }, { label: 'Rework', color: CHART.s1 }]} />
      <ResponsiveContainer width="100%" height={Math.max(140, data.length * 30)}>
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 12, bottom: 0, left: 0 }} barCategoryGap={7}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="short" width={96} {...axisProps} axisLine={false} tick={{ ...CHART.tick, fill: '#b5b5c0' }} />
          <Tooltip cursor={cursorFill} content={<ChartTooltip rows={(p) => [
            { name: 'Scrapped units', value: `${fmtInt(p.scrap)} · ${fmtEur(p.scrapCost)}`, color: CHART.s2 },
            { name: 'Reworked units', value: `${fmtInt(p.rework)} · ${fmtEur(p.reworkCost)}`, color: CHART.s1 },
            { name: 'Scrap share', value: fmtPct((p.scrap / (p.scrap + p.rework)) * 100) },
          ]} labelFormatter={(l, p) => p.label} />} />
          <Bar dataKey="scrap" stackId="d" fill={CHART.s2} maxBarSize={18} stroke="#121216" strokeWidth={1} />
          <Bar dataKey="rework" stackId="d" fill={CHART.s1} radius={[0, 4, 4, 0]} maxBarSize={18} stroke="#121216" strokeWidth={1} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}

export function ShiftChart({ recs, line }) {
  const data = useMemo(() => byShift(recs), [recs])
  const target = line?.targets.ppm
  return (
    <Card title="Defects by production shift" subtitle="Defect rate per shift · night shift typically carries higher risk">
      <ResponsiveContainer width="100%" height={168}>
        <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: -6 }} barCategoryGap="28%">
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} axisLine={false} tickFormatter={fmtCompact} width={48} />
          <Tooltip cursor={cursorFill} content={<ChartTooltip labelFormatter={(l, p) => `${l} · ${p.hours}`} rows={(p) => [
            { name: 'Defect rate', value: `${fmtPpm(p.ppm)} PPM`, color: CHART.s1 },
            { name: 'Defective units', value: fmtInt(p.defective) },
            { name: 'Produced', value: fmtInt(p.produced) },
            { name: 'FPY', value: fmtPct(p.fpy, 2) },
          ]} />} />
          {target && <ReferenceLine y={target} stroke={CHART.target} strokeDasharray="5 4" strokeOpacity={0.7} label={{ value: 'target', fill: '#8b8b96', fontSize: 10, position: 'insideTopRight' }} />}
          <Bar dataKey="ppm" fill={CHART.s1} radius={[4, 4, 0, 0]} maxBarSize={56}>
            <LabelList dataKey="ppm" position="top" formatter={(v) => fmtPpm(v)} style={{ fill: '#a3a3ad', fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px] text-ink-3">
        {data.map((s) => (
          <div key={s.id}>
            {fmtInt(s.defective)} defective / {fmtCompact(s.produced)}
          </div>
        ))}
      </div>
    </Card>
  )
}

export function WorkstationChart({ recs, line }) {
  const data = useMemo(() => byWorkstation(recs, line), [recs, line])
  return (
    <Card title="Defects by machine / workstation" subtitle="Where defects originate along the line · Pareto order">
      <ResponsiveContainer width="100%" height={data.length * 34 + 10}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 92, bottom: 0, left: 0 }} barCategoryGap={7}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="workstation" width={168} {...axisProps} axisLine={false} tick={{ ...CHART.tick, fill: '#b5b5c0' }} />
          <Tooltip cursor={cursorFill} content={<ChartTooltip labelFormatter={(l) => l} rows={(p) => [
            { name: 'Occurrences', value: fmtInt(p.occurrences), color: CHART.s1 },
            { name: 'Share', value: fmtPct(p.share) },
            { name: 'Cumulative', value: fmtPct(p.cumShare) },
            { name: 'Scrap / rework', value: `${fmtInt(p.scrap)} / ${fmtInt(p.rework)}` },
          ]} />} />
          <Bar dataKey="occurrences" radius={[0, 4, 4, 0]} maxBarSize={20}>
            {data.map((d, i) => (
              <Cell key={d.workstation} fill={CHART.s1} fillOpacity={i === 0 ? 1 : 0.55} />
            ))}
            <LabelList dataKey="share" position="right" formatter={(v) => `${fmtPct(v)} share`} style={{ fill: '#a3a3ad', fontSize: 11 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  )
}

export function TargetTable({ kpis, line }) {
  const checks = targetChecks(kpis, line)
  return (
    <Card title="Quality target vs actual" subtitle={`${checks.filter((c) => c.met).length} of ${checks.length} targets met`}>
      <div className="space-y-2.5">
        {checks.map((c) => {
          const ratio = c.better === 'lower' ? c.actual / c.target : (100 - c.actual) / Math.max(1e-9, 100 - c.target)
          const w = Math.min(1, ratio / 2)
          return (
            <div key={c.key} className="grid grid-cols-[130px_1fr_150px] items-center gap-3 text-[12px]">
              <span className="text-ink-2">{c.label}</span>
              <span className="relative h-2 rounded-full bg-white/5">
                <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${w * 100}%`, background: c.met ? CHART.ok : CHART.crit }} />
                <span className="absolute -top-1 h-4 w-0.5 rounded bg-white/70" style={{ left: '50%' }} />
              </span>
              <span className="flex items-center justify-end gap-2 tnum">
                <span className={c.met ? 'text-ok-text' : 'text-crit-text'}>{fmtBy(c.fmt, c.actual)}</span>
                <span className="text-ink-3">/ {fmtBy(c.fmt, c.target)}</span>
                <span className={`rounded px-1 text-[10px] ${c.met ? 'bg-ok/15 text-ok-text' : 'bg-crit/15 text-crit-text'}`}>{c.met ? 'MET' : 'MISS'}</span>
              </span>
            </div>
          )
        })}
        <p className="pt-1 text-[11px] text-ink-3">Bar = gap to target (marker = target; left of marker is better). FPY uses the yield loss (100 − FPY).</p>
      </div>
    </Card>
  )
}

function Mini({ label, value, sub, color }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
      <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-wider text-ink-3">
        <span className="h-2 w-2 rounded-sm" style={{ background: color }} /> {label}
      </div>
      <div className="font-display text-[17px] text-white tnum">{value}</div>
      <div className="text-[11px] text-ink-3">{sub}</div>
    </div>
  )
}
