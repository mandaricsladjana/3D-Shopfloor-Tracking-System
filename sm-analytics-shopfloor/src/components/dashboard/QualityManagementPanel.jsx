import { useMemo, useState } from 'react'
import { FileText, ClipboardList, AlarmClock, Repeat, Truck, ArrowLeftRight } from 'lucide-react'
import { byIssue, supplierBreakdown } from '../../data/metrics'
import { CATEGORY_BY_ID } from '../../data/config'
import { fmtDay } from '../../data/dates'
import { diffDays } from '../../data/dates'
import { fmtInt, fmtPct, fmtEur, fmtPpm } from '../../utils/format'
import { Card, Segmented, CHART } from '../ui'

const STATE_STYLE = {
  Overdue: 'bg-crit/15 text-crit-text border-crit/30',
  Open: 'bg-warn/10 text-warn border-warn/25',
  Closed: 'bg-ok/10 text-ok-text border-ok/25',
}
export const StateBadge = ({ s }) => <span className={`rounded border px-1.5 py-px text-[10.5px] font-medium ${STATE_STYLE[s] || 'border-brand/30 bg-brand/10 text-brand-2'}`}>{s}</span>

export function QMStats({ qm, kpis, supplier, compact }) {
  const tiles = [
    { icon: FileText, label: 'Open 8D reports', value: qm.open8D.length, sub: `${qm.eightDs.length - qm.open8D.length} closed to date`, tone: qm.open8D.length > 3 ? 'warn' : null },
    { icon: ClipboardList, label: 'Open corrective actions', value: qm.openCAs.length, sub: `${qm.closedInPeriod.length} closed in period` },
    { icon: AlarmClock, label: 'Overdue actions', value: qm.overdue.length, sub: qm.avgCloseDays ? `avg. closure ${qm.avgCloseDays.toFixed(0)} days` : 'past due date', tone: qm.overdue.length ? 'crit' : 'ok' },
    { icon: Repeat, label: 'Repeat defects', value: qm.repeats.length, sub: 'recurred after CA closure', tone: qm.repeats.length ? 'warn' : 'ok' },
    { icon: Truck, label: 'Supplier-related', value: fmtPct(supplier.share), sub: `${fmtInt(supplier.supplierOcc)} occurrences` },
    { icon: ArrowLeftRight, label: 'Internal : external', value: `${fmtInt(kpis.occurrences)} : ${kpis.complaints}`, sub: `${fmtPpm(kpis.customerPpm)} customer PPM` },
  ]
  const toneCls = { crit: 'text-crit-text', warn: 'text-warn', ok: 'text-ok-text' }
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-3' : 'grid-cols-3 2xl:grid-cols-6'}`}>
      {tiles.map((t) => (
        <div key={t.label} className="panel p-3">
          <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-wider text-ink-3">
            <t.icon size={13} className="text-brand-2" /> {t.label}
          </div>
          <div className={`mt-1 font-display text-[22px] leading-tight tnum ${toneCls[t.tone] || 'text-white'}`}>{t.value}</div>
          <div className="text-[11px] text-ink-3">{t.sub}</div>
        </div>
      ))}
    </div>
  )
}

export default function QualityManagementPanel({ summary, range }) {
  const { recs, qm, kpis, complaints } = summary
  const issues = useMemo(() => byIssue(recs), [recs])
  const supplier = useMemo(() => supplierBreakdown(recs), [recs])
  const prodDays = useMemo(() => new Set(recs.map((r) => r.date)).size, [recs])
  const repeatCodes = new Set(qm.repeats.map((r) => r.code))
  const [caFilter, setCaFilter] = useState('open')
  const caRows = caFilter === 'open' ? qm.caList.filter((a) => a.state !== 'Closed') : qm.caList
  const totalOcc = issues.reduce((a, i) => a + i.occurrences, 0)

  return (
    <div className="space-y-3">
      <QMStats qm={qm} kpis={kpis} supplier={supplier} />

      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-5">
        <Card className="2xl:col-span-3" title="Top recurring quality issues" subtitle={`Ranked by occurrences · presence = share of ${prodDays} production days`}>
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-edge text-left text-[10.5px] uppercase tracking-wider text-ink-3">
                <th className="pb-1.5 font-normal">Issue</th>
                <th className="pb-1.5 font-normal">Workstation</th>
                <th className="pb-1.5 text-right font-normal">Occ.</th>
                <th className="pb-1.5 text-right font-normal">Share</th>
                <th className="pb-1.5 text-right font-normal">Presence</th>
                <th className="pb-1.5 pl-2 font-normal">Flags</th>
              </tr>
            </thead>
            <tbody>
              {issues.slice(0, 7).map((i) => (
                <tr key={i.code} className="border-b border-white/[0.04] last:border-0">
                  <td className="py-1.5 pr-2">
                    <div className="text-ink">{i.desc}</div>
                    <div className="text-[10.5px] text-ink-3">{CATEGORY_BY_ID[i.category].label}</div>
                  </td>
                  <td className="py-1.5 pr-2 text-ink-2">{i.workstation.split(' ')[0]}</td>
                  <td className="py-1.5 text-right text-ink tnum">{fmtInt(i.occurrences)}</td>
                  <td className="py-1.5 text-right text-ink-2 tnum">{fmtPct((i.occurrences / totalOcc) * 100)}</td>
                  <td className="py-1.5 text-right text-ink-2 tnum">{fmtPct((i.days.size / prodDays) * 100, 0)}</td>
                  <td className="py-1.5 pl-2">
                    <div className="flex flex-wrap gap-1">
                      {repeatCodes.has(i.code) && <span className="rounded border border-warn/30 bg-warn/10 px-1 text-[10px] text-warn">REPEAT</span>}
                      {i.supplier && <span className="rounded border border-brand/30 bg-brand/10 px-1 text-[10px] text-brand-2">SUPPLIER</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="space-y-3 2xl:col-span-2">
          <Card title="Supplier-related defects" subtitle={`${fmtPct(supplier.share)} of internal occurrences traced to suppliers`}>
            {supplier.rows.length ? (
              <div className="space-y-2.5">
                {supplier.rows.map((s) => (
                  <div key={s.supplier}>
                    <div className="flex justify-between text-[12px]">
                      <span className="text-ink">{s.supplier}</span>
                      <span className="text-ink-2 tnum">{fmtInt(s.occurrences)} occ. · {fmtInt(s.scrap)} scrapped</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-white/5">
                      <div className="h-full rounded-full" style={{ width: `${(s.occurrences / supplier.rows[0].occurrences) * 100}%`, background: CHART.s2 }} />
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-ink-3">{s.issues.join(' · ')}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-ink-3">No supplier-attributed defects in this period.</p>
            )}
          </Card>
          <Card title="Internal vs external failures" subtitle="Detected in-plant vs found by the customer">
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
                <div className="text-[10.5px] uppercase tracking-wider text-ink-3">Internal</div>
                <div className="font-display text-lg text-white tnum">{fmtInt(kpis.defective)}</div>
                <div className="text-[11px] text-ink-3">defective units · {fmtEur(kpis.scrapCost + kpis.reworkCost)}</div>
              </div>
              <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
                <div className="text-[10.5px] uppercase tracking-wider text-ink-3">External</div>
                <div className="font-display text-lg text-white tnum">{kpis.complaints} <span className="text-[11px] text-ink-3">complaints</span></div>
                <div className="text-[11px] text-ink-3">{fmtInt(kpis.complaintQty)} parts · {fmtEur(kpis.externalCost)}</div>
              </div>
            </div>
            <div className="mt-2 text-[11px] text-ink-3">
              Detection effectiveness: <span className="text-ink-2 tnum">{fmtPct((kpis.defective / Math.max(1, kpis.defective + kpis.complaintQty)) * 100, 2)}</span> of nonconforming parts caught before shipment.
            </div>
            {complaints.length > 0 && (
              <ul className="mt-2 space-y-1 border-t border-white/5 pt-2 text-[11.5px]">
                {complaints.slice(-3).reverse().map((c) => (
                  <li key={c.id} className="flex justify-between gap-2">
                    <span className="truncate text-ink-2"><span className="text-ink-3 tnum">{fmtDay(c.date)}</span> · {c.customer.split(' · ')[0]} · {c.qty} pcs</span>
                    <span className="shrink-0 text-ink-3">{c.eightD}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 2xl:grid-cols-5">
        <Card
          className="2xl:col-span-3"
          title="Corrective actions"
          subtitle={`Status as of ${fmtDay(range.end)} · ${qm.openCAs.length} open, ${qm.overdue.length} overdue`}
          right={<Segmented options={[{ id: 'open', label: 'Open' }, { id: 'all', label: 'Open + closed in period' }]} value={caFilter} onChange={setCaFilter} />}
        >
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full text-[12px]">
              <thead className="sticky top-0 bg-panel">
                <tr className="border-b border-edge text-left text-[10.5px] uppercase tracking-wider text-ink-3">
                  <th className="pb-1.5 font-normal">ID</th>
                  <th className="pb-1.5 font-normal">Issue / action</th>
                  <th className="pb-1.5 font-normal">Owner</th>
                  <th className="pb-1.5 font-normal">Due</th>
                  <th className="pb-1.5 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {caRows.map((a) => (
                  <tr key={a.id} className="border-b border-white/[0.04] align-top last:border-0">
                    <td className="py-1.5 pr-2 text-ink-2 tnum whitespace-nowrap">{a.id}</td>
                    <td className="py-1.5 pr-2">
                      <div className="text-ink">{a.issue.desc}</div>
                      <div className="text-[10.5px] text-ink-3">{a.action} · {a.source}</div>
                    </td>
                    <td className="py-1.5 pr-2 text-ink-2">{a.owner}</td>
                    <td className="py-1.5 pr-2 text-ink-2 tnum whitespace-nowrap">
                      {fmtDay(a.due)}
                      {a.state === 'Overdue' && <div className="text-[10.5px] text-crit-text">+{diffDays(a.due, range.end)} d</div>}
                    </td>
                    <td className="py-1.5"><StateBadge s={a.state} /></td>
                  </tr>
                ))}
                {!caRows.length && (
                  <tr><td colSpan={5} className="py-4 text-center text-ink-3">No corrective actions in this view.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="2xl:col-span-2" title="8D problem-solving reports" subtitle={`${qm.open8D.length} open · discipline reached as of ${fmtDay(range.end)}`}>
          <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {qm.eightDs.filter((e) => e.step !== 'Closed' || e.closed >= range.start).slice().reverse().map((e) => {
              const n = e.step === 'Closed' ? 8 : +e.step.slice(1)
              return (
                <div key={e.id} className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink tnum">{e.id}</span>
                    <StateBadge s={e.step === 'Closed' ? 'Closed' : e.step} />
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-ink-2">{e.issue.desc}</div>
                  <div className="mt-1.5 flex gap-0.5">
                    {Array.from({ length: 8 }, (_, i) => (
                      <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i < n ? (e.step === 'Closed' ? CHART.ok : CHART.s1) : 'rgba(255,255,255,.07)' }} />
                    ))}
                  </div>
                  <div className="mt-1 text-[10.5px] text-ink-3">{e.source} · opened {fmtDay(e.opened)}</div>
                </div>
              )
            })}
            {!qm.eightDs.length && <p className="text-[12px] text-ink-3">No 8D reports.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}
