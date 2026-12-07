import { AlertOctagon, AlertTriangle, Info, TrendingUp, ArrowUpRight, Sparkles } from 'lucide-react'
import { Card } from './ui'

const SEV = {
  critical: { icon: AlertOctagon, color: '#eb6263', bg: 'rgba(220,60,61,.08)', label: 'Critical' },
  warning: { icon: AlertTriangle, color: '#fbb315', bg: 'rgba(251,179,21,.07)', label: 'Warning' },
  info: { icon: Info, color: '#a78bfa', bg: 'rgba(139,92,246,.07)', label: 'Insight' },
  positive: { icon: TrendingUp, color: '#53c556', bg: 'rgba(10,172,35,.07)', label: 'Positive' },
}

// Dynamic, rule-generated insights. Each row links to the line it refers to.
export default function ManagementInsights({ insights, onOpenLine, title = 'Quality management insights', subtitle, columns = 1 }) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Sparkles size={15} className="text-brand-2" />
          {title}
        </span>
      }
      subtitle={subtitle || 'Generated from the live dataset for the selected period — not hardcoded'}
    >
      <ul className={`grid gap-2 ${columns === 2 ? 'xl:grid-cols-2' : ''}`}>
        {insights.map((it) => {
          const s = SEV[it.severity]
          const clickable = !!it.lineId && onOpenLine
          return (
            <li key={it.id}>
              <button
                disabled={!clickable}
                onClick={() => clickable && onOpenLine(it.lineId)}
                className={`group flex h-full w-full items-start gap-3 rounded-lg border border-white/5 px-3 py-2.5 text-left transition ${clickable ? 'hover:border-brand/40' : 'cursor-default'}`}
                style={{ background: s.bg }}
              >
                <s.icon size={16} className="mt-0.5 shrink-0" style={{ color: s.color }} />
                <span className="flex-1 text-[12.5px] leading-snug text-ink">
                  <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: s.color }}>
                    {s.label}
                  </span>
                  {it.text}
                </span>
                {clickable && <ArrowUpRight size={14} className="mt-0.5 shrink-0 text-ink-3 transition group-hover:text-brand-2" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
