import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Baby,
  CalendarDays,
  Calculator,
  CircleCheck,
  Info,
  LockKeyhole,
  RotateCcw,
  Ruler,
  Scale,
  Sparkles,
  WifiOff,
} from 'lucide-react'
import ClinicalSummary from './components/ClinicalSummary.jsx'
import NutriCalcMark from './components/NutriCalcMark.jsx'
import PlausibilityNotice from './components/PlausibilityNotice.jsx'
import ResultCard from './components/ResultCard.jsx'
import { todayInputValue } from './lib/dates.js'
import { OFFLINE_READY_EVENT, offlineSupportIsReady } from './pwa.js'
import {
  evaluateNutrition,
  kilogramsToPoundsAndOunces,
  poundsAndOuncesToKilograms,
  validateAssessment,
} from './lib/nutrition.js'

const initialValues = {
  sex: 'male',
  dateOfBirth: '',
  assessmentDate: todayInputValue(),
  weight: '',
  weightOunces: '0',
  weightUnit: 'lb',
  lengthHeight: '',
  measurementMode: 'lying',
}

function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
      {message}
    </p>
  )
}

function App() {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [offlineReady, setOfflineReady] = useState(offlineSupportIsReady)
  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine,
  )

  const today = useMemo(() => todayInputValue(), [])

  useEffect(() => {
    const markOfflineReady = () => setOfflineReady(true)
    const markOnline = () => setIsOnline(true)
    const markOffline = () => setIsOnline(false)

    if (offlineSupportIsReady()) markOfflineReady()

    window.addEventListener(OFFLINE_READY_EVENT, markOfflineReady)
    window.addEventListener('online', markOnline)
    window.addEventListener('offline', markOffline)

    return () => {
      window.removeEventListener(OFFLINE_READY_EVENT, markOfflineReady)
      window.removeEventListener('online', markOnline)
      window.removeEventListener('offline', markOffline)
    }
  }, [])

  const convertedWeight = useMemo(() => {
    if (!String(values.weight).trim()) return null

    if (values.weightUnit === 'kg') {
      const converted = kilogramsToPoundsAndOunces(values.weight)
      if (!Number.isFinite(converted.pounds) || converted.pounds < 0) return null
      return `${converted.pounds} lb ${converted.ounces} oz`
    }

    const ounces = Number(values.weightOunces)
    if (!Number.isInteger(ounces) || ounces < 0 || ounces > 15) return null
    const converted = poundsAndOuncesToKilograms(values.weight, ounces)
    if (!Number.isFinite(converted) || converted <= 0) return null
    return `${converted.toFixed(2)} kg`
  }, [values.weight, values.weightOunces, values.weightUnit])

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setSubmitError('')
  }

  function updateWeightUnit(event) {
    const nextUnit = event.target.value

    setValues((current) => {
      if (current.weightUnit === nextUnit) return current

      if (!String(current.weight).trim()) {
        return { ...current, weightUnit: nextUnit, weightOunces: '0' }
      }

      if (nextUnit === 'lb') {
        const converted = kilogramsToPoundsAndOunces(current.weight)
        return {
          ...current,
          weightUnit: nextUnit,
          weight: Number.isFinite(converted.pounds)
            ? String(converted.pounds)
            : current.weight,
          weightOunces: Number.isFinite(converted.ounces)
            ? String(converted.ounces)
            : '0',
        }
      }

      const converted = poundsAndOuncesToKilograms(
        current.weight,
        current.weightOunces,
      )
      return {
        ...current,
        weightUnit: nextUnit,
        weight: Number.isFinite(converted) ? String(converted) : current.weight,
        weightOunces: '0',
      }
    })
    setErrors((current) => ({
      ...current,
      weight: undefined,
      weightOunces: undefined,
      weightUnit: undefined,
    }))
    setSubmitError('')
  }

  function focusFirstError(validationErrors) {
    const firstField = Object.keys(validationErrors)[0]
    if (!firstField) return

    requestAnimationFrame(() => {
      document.querySelector(`[name="${firstField}"]`)?.focus()
    })
  }

  function loadExample() {
    setValues({
      sex: 'female',
      dateOfBirth: '2023-07-28',
      assessmentDate: '2026-07-28',
      weight: '20',
      weightOunces: '1',
      weightUnit: 'lb',
      lengthHeight: '85',
      measurementMode: 'standing',
    })
    setResult(null)
    setErrors({})
    setSubmitError('')
  }

  function reset() {
    setValues(initialValues)
    setErrors({})
    setResult(null)
    setSubmitError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const validationErrors = validateAssessment(values)
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      setResult(null)
      setSubmitError('Completa o corrige los campos marcados para continuar.')
      focusFirstError(validationErrors)
      return
    }

    setSubmitError('')

    setIsLoading(true)
    try {
      const assessment = await evaluateNutrition(values)
      setResult(assessment)
      requestAnimationFrame(() => {
        document.getElementById('resultados')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    } catch (error) {
      if (error.validationErrors) {
        setErrors(error.validationErrors)
        setResult(null)
        setSubmitError(
          error.message ||
            'Las mediciones ingresadas no permiten obtener un resultado confiable.',
        )
        focusFirstError(error.validationErrors)
      } else {
        setSubmitError('No fue posible completar el cálculo. Revisa los datos e inténtalo de nuevo.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen text-slate-800">
      <header className="border-b border-white/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-teal-900 text-white shadow-lg shadow-teal-900/15">
              <NutriCalcMark className="size-7" />
            </span>
            <div>
              <p className="font-bold tracking-tight text-slate-900">NutriCalc</p>
              <p className="text-xs font-medium text-slate-500">Crecimiento infantil</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:flex">
            <LockKeyhole size={14} />
            Sin registro de datos
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3 pb-12 pt-7 min-[380px]:px-4 sm:px-6 sm:pb-14 sm:pt-12 lg:px-8">
        <section className="mb-7 max-w-3xl sm:mb-9">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-teal-800">
              <Sparkles size={13} />
              Patrones OMS
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              0–59 meses
            </span>
            {offlineReady && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <WifiOff size={13} />
                {isOnline ? 'Listo sin internet' : 'Funcionando sin conexión'}
              </span>
            )}
          </div>
          <h1 className="text-[2.25rem] font-black leading-[1.05] tracking-[-0.04em] text-slate-950 sm:text-5xl">
            Evaluación nutricional{' '}
            <span className="text-teal-800">clara y rápida.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Calcula puntajes Z para peso, longitud o talla y edad, con una interpretación
            separada de cada indicador.
          </p>
        </section>

        <div className="grid items-start gap-5 sm:gap-7 lg:grid-cols-[410px_minmax(0,1fr)]">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="min-w-0 rounded-[24px] border border-white/80 bg-white p-4 shadow-[0_22px_70px_rgba(24,64,68,0.10)] min-[380px]:p-5 sm:rounded-[30px] sm:p-6 lg:sticky lg:top-5"
          >
            <div className="mb-6 flex flex-col items-start gap-3 min-[380px]:flex-row min-[380px]:justify-between min-[380px]:gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
                  Datos de evaluación
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
                  Mediciones del niño
                </h2>
              </div>
              <button
                type="button"
                onClick={loadExample}
                className="shrink-0 rounded-xl bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-100"
              >
                Ver ejemplo
              </button>
            </div>

            <fieldset>
              <legend className="mb-2.5 text-sm font-semibold text-slate-700">
                Sexo registrado al nacer
              </legend>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'male', label: 'Niño' },
                  { value: 'female', label: 'Niña' },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                      values.sex === option.value
                        ? 'border-teal-700 bg-teal-50 text-teal-900 ring-2 ring-teal-700/10'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="sex"
                      value={option.value}
                      checked={values.sex === option.value}
                      onChange={updateField}
                    />
                    <Baby size={17} />
                    {option.label}
                  </label>
                ))}
              </div>
              <FieldError message={errors.sex} />
            </fieldset>

            <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <label className="block min-w-0">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <CalendarDays size={16} className="text-teal-700" />
                  Fecha de nacimiento
                </span>
                <div className="date-control">
                  <input
                    type="date"
                    name="dateOfBirth"
                    value={values.dateOfBirth}
                    max={values.assessmentDate || today}
                    onInput={updateField}
                    aria-invalid={Boolean(errors.dateOfBirth)}
                    aria-describedby={errors.dateOfBirth ? 'dateOfBirth-error' : undefined}
                    className="form-control date-control-input"
                  />
                </div>
                <FieldError id="dateOfBirth-error" message={errors.dateOfBirth} />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <CalendarDays size={16} className="text-teal-700" />
                  Fecha de evaluación
                </span>
                <div className="date-control">
                  <input
                    type="date"
                    name="assessmentDate"
                    value={values.assessmentDate}
                    min={values.dateOfBirth || undefined}
                    max={today}
                    onInput={updateField}
                    aria-invalid={Boolean(errors.assessmentDate)}
                    aria-describedby={errors.assessmentDate ? 'assessmentDate-error' : undefined}
                    className="form-control date-control-input"
                  />
                </div>
                <FieldError id="assessmentDate-error" message={errors.assessmentDate} />
              </label>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 min-[390px]:grid-cols-2">
              <div className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="weight"
                    className="flex items-center gap-2 text-sm font-semibold text-slate-700"
                  >
                    <Scale size={16} className="text-teal-700" />
                    Peso
                  </label>
                  <fieldset>
                    <legend className="sr-only">Unidad de peso</legend>
                    <div className="flex rounded-lg bg-slate-100 p-0.5">
                      {[
                        { value: 'lb', label: 'lb' },
                        { value: 'kg', label: 'kg' },
                      ].map((unit) => (
                        <label
                          key={unit.value}
                          className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold transition ${
                            values.weightUnit === unit.value
                              ? 'bg-white text-teal-800 shadow-sm'
                              : 'text-slate-500'
                          }`}
                        >
                          <input
                            className="sr-only"
                            type="radio"
                            name="weightUnit"
                            value={unit.value}
                            checked={values.weightUnit === unit.value}
                            onChange={updateWeightUnit}
                          />
                          {unit.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
                {values.weightUnit === 'kg' ? (
                  <div className="relative">
                    <input
                      id="weight"
                      inputMode="decimal"
                      type="number"
                      name="weight"
                      value={values.weight}
                      min="0.5"
                      max="60"
                      step="0.01"
                      placeholder="Ej. 12.4"
                      onChange={updateField}
                      aria-invalid={Boolean(errors.weight)}
                      aria-describedby={
                        errors.weight ? 'weight-error weight-conversion' : 'weight-conversion'
                      }
                      className="form-control pr-11"
                    />
                    <span className="unit-label">kg</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative min-w-0">
                      <input
                        id="weight"
                        inputMode="numeric"
                        type="number"
                        name="weight"
                        value={values.weight}
                        min="0"
                        max="132"
                        step="1"
                        placeholder="Ej. 20"
                        onChange={updateField}
                        aria-label="Libras"
                        aria-invalid={Boolean(errors.weight)}
                        aria-describedby={
                          errors.weight
                            ? 'weight-error weight-conversion'
                            : 'weight-conversion'
                        }
                        className="form-control pr-10"
                      />
                      <span className="unit-label">lb</span>
                    </div>
                    <div className="relative min-w-0">
                      <input
                        id="weightOunces"
                        inputMode="numeric"
                        type="number"
                        name="weightOunces"
                        value={values.weightOunces}
                        min="0"
                        max="15"
                        step="1"
                        placeholder="Ej. 1"
                        onChange={updateField}
                        aria-label="Onzas"
                        aria-invalid={Boolean(errors.weightOunces)}
                        aria-describedby={
                          errors.weightOunces
                            ? 'weightOunces-error weight-conversion'
                            : 'weight-conversion'
                        }
                        className="form-control pr-10"
                      />
                      <span className="unit-label">oz</span>
                    </div>
                  </div>
                )}
                <p
                  id="weight-conversion"
                  aria-live="polite"
                  className="mt-1.5 min-h-4 text-xs font-semibold text-teal-700"
                >
                  {convertedWeight ? `Equivale a ${convertedWeight}` : 'La conversión aparecerá aquí'}
                </p>
                <FieldError id="weight-error" message={errors.weight || errors.weightUnit} />
                <FieldError id="weightOunces-error" message={errors.weightOunces} />
              </div>

              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Ruler size={16} className="text-teal-700" />
                  Longitud/talla
                </span>
                <div className="relative">
                  <input
                    inputMode="decimal"
                    type="number"
                    name="lengthHeight"
                    value={values.lengthHeight}
                    min="30"
                    max="130"
                    step="0.1"
                    placeholder="Ej. 86.5"
                    onChange={updateField}
                    aria-invalid={Boolean(errors.lengthHeight)}
                    aria-describedby={errors.lengthHeight ? 'lengthHeight-error' : undefined}
                    className="form-control pr-11"
                  />
                  <span className="unit-label">cm</span>
                </div>
                <FieldError id="lengthHeight-error" message={errors.lengthHeight} />
              </label>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-slate-700">
                Posición de medición
              </legend>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                {[
                  { value: 'lying', label: 'Acostado', detail: 'Longitud' },
                  { value: 'standing', label: 'De pie', detail: 'Talla' },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`cursor-pointer rounded-2xl border px-3 py-3 text-center transition ${
                      values.measurementMode === option.value
                        ? 'border-teal-700 bg-teal-50 text-teal-900'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="measurementMode"
                      value={option.value}
                      checked={values.measurementMode === option.value}
                      onChange={updateField}
                    />
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="mt-0.5 block text-[11px] opacity-70">{option.detail}</span>
                  </label>
                ))}
              </div>
              <FieldError message={errors.measurementMode} />
            </fieldset>

            {submitError && (
              <div
                role="alert"
                className="mt-4 flex gap-2 rounded-2xl bg-rose-50 p-3 text-sm text-rose-700"
              >
                <AlertTriangle className="mt-0.5 shrink-0" size={17} />
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-900 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-900/20 transition hover:-translate-y-0.5 hover:bg-teal-800 disabled:cursor-wait disabled:opacity-70"
            >
              <Calculator size={18} />
              {isLoading ? 'Calculando…' : 'Calcular evaluación'}
            </button>
            <button
              type="button"
              onClick={reset}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
            >
              <RotateCcw size={16} />
              Limpiar datos
            </button>
          </form>

          <section id="resultados" className="min-w-0 scroll-mt-6">
            {!result ? (
              <div className="grid min-h-[360px] place-items-center rounded-[24px] border border-dashed border-teal-200 bg-white/55 p-5 text-center sm:min-h-[520px] sm:rounded-[30px] sm:p-8">
                <div className="max-w-md">
                  <span className="mx-auto grid size-20 place-items-center rounded-[28px] bg-teal-50 text-teal-800">
                    <Calculator size={35} strokeWidth={1.8} />
                  </span>
                  <h2 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
                    Los resultados aparecerán aquí
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Completa las mediciones para obtener la interpretación de peso/talla,
                    talla/edad y peso/edad, sin guardar información personal.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {['P/T', 'T/E', 'P/E', 'IMC/E'].map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-[28px] bg-teal-950 p-5 text-white shadow-[0_20px_60px_rgba(8,68,71,0.18)] sm:p-6">
                  <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.13em] text-teal-200">
                        Evaluación calculada
                      </p>
                      <h2 className="mt-1 text-2xl font-bold tracking-tight">
                        {result.age.formatted}
                      </h2>
                      <p className="mt-1 text-sm text-teal-100/75">
                        {result.age.months}{' '}
                        {result.age.months === 1 ? 'mes cumplido' : 'meses cumplidos'} ·{' '}
                        {result.age.days} {result.age.days === 1 ? 'día' : 'días'}
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-2xl bg-white/8 px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase text-teal-200">Peso</p>
                        <p className="mt-0.5 font-bold">{result.measurements.weight} kg</p>
                        <p className="mt-0.5 text-[10px] font-semibold text-teal-100/70">
                          {result.measurements.weightPounds} lb{' '}
                          {result.measurements.weightOunces} oz
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/8 px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase text-teal-200">
                          {result.measurements.adjustment.referenceType === 'length'
                            ? 'Longitud'
                            : 'Talla'}
                        </p>
                        <p className="mt-0.5 font-bold">
                          {result.measurements.adjustedLengthHeight} cm
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/8 px-3 py-2.5">
                        <p className="text-[10px] font-semibold uppercase text-teal-200">IMC</p>
                        <p className="mt-0.5 font-bold">{result.measurements.bmi}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <ClinicalSummary indicators={result.indicators} />

                {!result.acuteAvailable && (
                  <div className="flex gap-3 rounded-[24px] border border-amber-200 bg-amber-50 p-4 text-amber-900">
                    <Info className="mt-0.5 shrink-0" size={21} />
                    <p className="text-sm leading-6">
                      No fue posible calcular peso para longitud/talla porque la medición está
                      fuera del rango cubierto por la tabla OMS correspondiente. Los demás
                      indicadores siguen disponibles.
                    </p>
                  </div>
                )}

                <PlausibilityNotice
                  indicators={result.plausibility.flaggedIndicators}
                />

                <div className="grid gap-5 xl:grid-cols-2">
                  {result.indicators.map((indicator, index) => (
                    <div
                      key={indicator.key}
                      className={index === 0 ? 'xl:col-span-2' : undefined}
                    >
                      <ResultCard indicator={indicator} featured={index === 0} />
                    </div>
                  ))}
                </div>

                {result.bmiIndicator && (
                  <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_18px_55px_rgba(24,64,68,0.06)] min-[380px]:p-5 sm:rounded-[26px]">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-11 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                          <Activity size={20} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-900">IMC para la edad</h3>
                          <p className="mt-0.5 text-sm text-slate-500">
                            Resultado complementario al peso para longitud/talla
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-700">
                          Z {result.bmiIndicator.zScore > 0 ? '+' : ''}
                          {result.bmiIndicator.zScore.toFixed(2)}
                        </span>
                        <span className="rounded-full bg-violet-50 px-3 py-1.5 text-sm font-semibold text-violet-700">
                          {result.bmiIndicator.classification.shortLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {result.measurements.adjustment.correction !== 0 && (
                  <div className="flex gap-3 rounded-[22px] border border-sky-100 bg-sky-50/70 p-4 text-sky-900">
                    <Info className="mt-0.5 shrink-0" size={19} />
                    <p className="text-sm leading-6">
                      Se aplicó el ajuste recomendado de{' '}
                      <strong>
                        {result.measurements.adjustment.correction > 0 ? '+' : ''}
                        {result.measurements.adjustment.correction} cm
                      </strong>{' '}
                      porque la posición informada no corresponde a la referencia esperada para
                      la edad.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: CircleCheck,
              title: 'Indicadores separados',
              text: 'Evita confundir desnutrición aguda, retardo de crecimiento y bajo peso.',
            },
            {
              icon: LockKeyhole,
              title: 'Privacidad por diseño',
              text: 'No solicita nombre ni expediente y no envía las mediciones a un servidor.',
            },
            {
              icon: Info,
              title: 'Apoyo a la decisión',
              text: 'El resultado orienta la evaluación, pero no sustituye el criterio clínico.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="rounded-[24px] border border-white/80 bg-white/70 p-5"
            >
              <Icon className="text-teal-700" size={21} />
              <h3 className="mt-3 font-bold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-500">{text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs leading-5 text-slate-500 sm:px-6 lg:px-8">
          <p>
            Basado en los Patrones de Crecimiento Infantil de la Organización Mundial de la
            Salud para menores de cinco años.
          </p>
          <p>
            Herramienta de apoyo. Ante signos de peligro o resultados extremos, confirma las
            mediciones y aplica el protocolo clínico institucional vigente.
          </p>
          <p className="pt-2 text-center text-slate-600">
            © 2026 <strong className="font-bold text-slate-800">hercor.nexus</strong> — Todos los
            derechos reservados
          </p>
        </div>
      </footer>
    </div>
  )
}

export default App
