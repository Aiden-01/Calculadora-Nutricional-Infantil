const toneStyles = {
  healthy: {
    card: 'border-emerald-200 bg-emerald-50/70',
    accent: 'bg-emerald-500',
    classification: 'text-emerald-800',
  },
  warning: {
    card: 'border-amber-200 bg-amber-50/70',
    accent: 'bg-amber-400',
    classification: 'text-amber-900',
  },
  danger: {
    card: 'border-orange-200 bg-orange-50/70',
    accent: 'bg-orange-500',
    classification: 'text-orange-900',
  },
  critical: {
    card: 'border-rose-200 bg-rose-50/70',
    accent: 'bg-rose-500',
    classification: 'text-rose-900',
  },
}

export default function ClinicalSummary({ indicators }) {
  if (!indicators.length) return null

  return (
    <section
      aria-labelledby="resumen-indicadores"
      className="rounded-[24px] border border-slate-200/90 bg-white p-4 shadow-[0_14px_40px_rgba(24,64,68,0.05)] sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-teal-700">
            Lectura rápida
          </p>
          <h3 id="resumen-indicadores" className="mt-0.5 font-bold text-slate-900">
            Resumen de indicadores
          </h3>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">
          {indicators.length} resultados
        </span>
      </div>

      <div className="mt-4 grid gap-2 min-[520px]:grid-cols-3">
        {indicators.map((indicator) => {
          const tone = toneStyles[indicator.classification.tone]

          return (
            <article
              key={indicator.key}
              className={`flex min-w-0 items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 min-[520px]:block ${tone.card}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`size-2 shrink-0 rounded-full ${tone.accent}`} />
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    {indicator.abbreviation}
                  </p>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">{indicator.name}</p>
              </div>
              <p
                className={`shrink-0 text-right text-sm font-bold min-[520px]:mt-3 min-[520px]:text-left ${tone.classification}`}
              >
                {indicator.classification.shortLabel}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
