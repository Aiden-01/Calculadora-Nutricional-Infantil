import { AlertTriangle } from 'lucide-react'

const CHECK_ORDER = [
  'fechas',
  'peso',
  'unidad registrada',
  'longitud/talla',
  'técnica de medición',
]

const CHECKS_BY_INDICATOR = {
  'weight-for-length-height': [
    'peso',
    'unidad registrada',
    'longitud/talla',
    'técnica de medición',
  ],
  'length-height-for-age': ['fechas', 'longitud/talla', 'técnica de medición'],
  'weight-for-age': ['fechas', 'peso', 'unidad registrada'],
  'bmi-for-age': [
    'fechas',
    'peso',
    'unidad registrada',
    'longitud/talla',
    'técnica de medición',
  ],
}

export function formatZScore(zScore) {
  const value = Math.abs(zScore).toFixed(2)
  if (zScore < 0) return `−${value}`
  if (zScore > 0) return `+${value}`
  return value
}

export function getPlausibilityChecks(indicators) {
  const requestedChecks = new Set(
    indicators.flatMap((indicator) => CHECKS_BY_INDICATOR[indicator.key] || []),
  )

  return CHECK_ORDER.filter((check) => requestedChecks.has(check))
}

export default function PlausibilityNotice({ indicators }) {
  if (!indicators.length) return null

  const isSingleIndicator = indicators.length === 1
  const checks = getPlausibilityChecks(indicators)
  const indicatorSummary = indicators
    .map(
      (indicator) =>
        `${indicator.abbreviation} (Z ${formatZScore(indicator.zScore)})`,
    )
    .join(' · ')

  return (
    <aside
      role="note"
      aria-label="Verificación de datos recomendada"
      className="rounded-[24px] border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-4 shadow-[0_14px_40px_rgba(146,95,13,0.07)] sm:p-5"
    >
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <AlertTriangle size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-slate-900">
              Verificación de datos recomendada
            </p>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-amber-800">
              Valor atípico
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {isSingleIndicator ? 'El indicador' : 'Los indicadores'}{' '}
            <strong className="font-semibold text-slate-800">{indicatorSummary}</strong>{' '}
            {isSingleIndicator ? 'está' : 'están'} fuera del intervalo de referencia
            OMS.
            <span className="mt-1 block">
              Verifica antes de {isSingleIndicator ? 'interpretarlo' : 'interpretarlos'}:{' '}
              <strong className="font-semibold text-slate-700">
                {checks.join(' · ')}
              </strong>
              .
            </span>
          </p>
        </div>
      </div>
    </aside>
  )
}
