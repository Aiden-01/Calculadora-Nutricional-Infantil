import { AlertTriangle, CircleCheck, Ruler, Scale } from 'lucide-react'
import ZScoreScale from './ZScoreScale.jsx'

const toneStyles = {
  healthy: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    border: 'border-emerald-300',
    icon: 'bg-emerald-50 text-emerald-700',
    shadow: 'shadow-[0_18px_55px_rgba(16,185,129,0.10)]',
  },
  warning: {
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    border: 'border-amber-300',
    icon: 'bg-amber-50 text-amber-700',
    shadow: 'shadow-[0_18px_55px_rgba(245,158,11,0.11)]',
  },
  danger: {
    badge: 'bg-orange-50 text-orange-800 ring-orange-200',
    border: 'border-orange-300',
    icon: 'bg-orange-50 text-orange-700',
    shadow: 'shadow-[0_18px_55px_rgba(249,115,22,0.12)]',
  },
  critical: {
    badge: 'bg-rose-50 text-rose-800 ring-rose-200',
    border: 'border-rose-300',
    icon: 'bg-rose-50 text-rose-700',
    shadow: 'shadow-[0_18px_55px_rgba(244,63,94,0.12)]',
  },
}

function formatPercentile(percentile) {
  if (percentile < 0.1) return '< 0.1'
  if (percentile > 99.9) return '> 99.9'
  return percentile.toFixed(1)
}

export default function ResultCard({ indicator, featured = false }) {
  const tone = toneStyles[indicator.classification.tone]
  const isHeight = indicator.key === 'length-height-for-age'
  const Icon = isHeight ? Ruler : Scale

  return (
    <article
      className={`min-w-0 rounded-[24px] border-2 bg-white p-4 min-[380px]:p-5 sm:rounded-[26px] ${tone.border} ${tone.shadow} ${
        featured ? 'sm:p-6' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tone.icon}`}>
            <Icon size={21} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-900">{indicator.name}</h3>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                {indicator.abbreviation}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">{indicator.meaning}</p>
          </div>
        </div>
        {indicator.implausible && (
          <span title="Fuera del rango de plausibilidad estadística OMS; confirma la medición">
            <AlertTriangle className="text-amber-500" size={21} />
          </span>
        )}
      </div>

      <div className="mt-5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-inset ${tone.badge}`}
        >
          {indicator.classification.tone === 'healthy' && <CircleCheck size={15} />}
          {indicator.classification.shortLabel}
        </span>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {indicator.classification.description}
        </p>
      </div>

      <ZScoreScale zScore={indicator.zScore} type={isHeight ? 'height' : 'acute'} />

      <div className="mt-4 grid grid-cols-2 gap-2 min-[380px]:gap-3">
        <div className="min-w-0 rounded-2xl bg-slate-50 px-3 py-3 min-[380px]:px-4">
          <p className="text-xs font-medium text-slate-500">Puntaje Z</p>
          <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            {indicator.zScore > 0 ? '+' : ''}
            {indicator.zScore.toFixed(2)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl bg-slate-50 px-3 py-3 min-[380px]:px-4">
          <p className="text-xs font-medium text-slate-500">Percentil</p>
          <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            {formatPercentile(indicator.percentile)}
          </p>
        </div>
      </div>
    </article>
  )
}
