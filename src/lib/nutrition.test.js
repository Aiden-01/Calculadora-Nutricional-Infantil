import { describe, expect, it } from 'vitest'
import { differenceInDays, parseDateInput } from './dates.js'
import {
  __testing,
  adjustLengthHeight,
  evaluateNutrition,
  kilogramsToPoundsAndOunces,
  poundsAndOuncesToKilograms,
  validateAssessment,
} from './nutrition.js'

describe('fechas de evaluación', () => {
  it('calcula días sin depender de la zona horaria', () => {
    const birth = parseDateInput('2024-01-01')
    const assessment = parseDateInput('2024-02-01')
    expect(differenceInDays(birth, assessment)).toBe(31)
  })

  it('rechaza evaluaciones a partir del quinto cumpleaños', () => {
    const errors = validateAssessment({
      sex: 'male',
      dateOfBirth: '2020-06-15',
      assessmentDate: '2025-06-15',
      weight: '18',
      lengthHeight: '105',
      measurementMode: 'standing',
    })
    expect(errors.dateOfBirth).toMatch(/menores de 5 años/)
  })
})

describe('ajuste por posición', () => {
  it('suma 0.7 cm si un menor de 2 años fue medido de pie', () => {
    expect(adjustLengthHeight(75, 365, 'standing')).toMatchObject({
      adjusted: 75.7,
      correction: 0.7,
      expectedMode: 'lying',
    })
  })

  it('resta 0.7 cm si un mayor de 2 años fue medido acostado', () => {
    expect(adjustLengthHeight(90, 900, 'lying')).toMatchObject({
      adjusted: 89.3,
      correction: -0.7,
      expectedMode: 'standing',
    })
  })
})

describe('validación de entradas', () => {
  it('muestra errores específicos para los campos obligatorios vacíos', () => {
    const errors = validateAssessment({
      sex: 'male',
      dateOfBirth: '',
      assessmentDate: '',
      weight: '',
      weightOunces: '0',
      weightUnit: 'kg',
      lengthHeight: '',
      measurementMode: 'lying',
    })

    expect(errors.dateOfBirth).toMatch(/obligatoria/)
    expect(errors.assessmentDate).toMatch(/obligatoria/)
    expect(errors.weight).toMatch(/obligatorio/)
    expect(errors.lengthHeight).toMatch(/obligatoria/)
  })

  it('separa kilogramos en libras y onzas enteras', () => {
    expect(kilogramsToPoundsAndOunces(9.1)).toEqual({
      pounds: 20,
      ounces: 1,
    })
    expect(poundsAndOuncesToKilograms(20, 1)).toBeCloseTo(9.1, 1)
  })

  it('rechaza libras decimales y onzas fuera de 0–15', () => {
    const baseValues = {
      sex: 'female',
      dateOfBirth: '2023-07-28',
      assessmentDate: '2026-07-28',
      weightUnit: 'lb',
      lengthHeight: '85',
      measurementMode: 'standing',
    }

    expect(
      validateAssessment({ ...baseValues, weight: '20.5', weightOunces: '0' }).weight,
    ).toMatch(/número entero/)
    expect(
      validateAssessment({ ...baseValues, weight: '20', weightOunces: '16' })
        .weightOunces,
    ).toMatch(/0 y 15/)
  })
})

describe('clasificaciones', () => {
  it('respeta los puntos de corte de desnutrición aguda', () => {
    expect(__testing.classifyAcute(-3.01).shortLabel).toBe('DA severa')
    expect(__testing.classifyAcute(-3).shortLabel).toBe('DA moderada')
    expect(__testing.classifyAcute(-2).shortLabel).toBe('Normal')
    expect(__testing.classifyAcute(1.01).shortLabel).toBe('Riesgo de sobrepeso')
    expect(__testing.classifyAcute(2.01).shortLabel).toBe('Sobrepeso')
    expect(__testing.classifyAcute(3.01).shortLabel).toBe('Obesidad')
  })
})

describe('cálculo con patrones OMS', () => {
  it('reproduce el ejemplo clínico de una niña de 3 años, 85 cm y 9.1 kg', async () => {
    const result = await evaluateNutrition({
      sex: 'female',
      dateOfBirth: '2023-07-28',
      assessmentDate: '2026-07-28',
      weight: '9.1',
      weightOunces: '0',
      weightUnit: 'kg',
      lengthHeight: '85',
      measurementMode: 'standing',
    })

    const acute = result.indicators.find(
      (indicator) => indicator.key === 'weight-for-length-height',
    )
    expect(acute.zScore).toBeLessThan(-2)
    expect(acute.zScore).toBeGreaterThanOrEqual(-3)
    expect(acute.classification.shortLabel).toBe('DA moderada')
  })

  it('produce el mismo resultado cuando el peso se ingresa en libras', async () => {
    const result = await evaluateNutrition({
      sex: 'female',
      dateOfBirth: '2023-07-28',
      assessmentDate: '2026-07-28',
      weight: '20',
      weightOunces: '1',
      weightUnit: 'lb',
      lengthHeight: '85',
      measurementMode: 'standing',
    })

    expect(result.measurements.weight).toBeCloseTo(9.1, 1)
    expect(result.measurements.weightPounds).toBe(20)
    expect(result.measurements.weightOunces).toBe(1)
  })

  it('marca combinaciones fuera de plausibilidad OMS sin bloquear el cálculo', async () => {
    const result = await evaluateNutrition({
      sex: 'female',
      dateOfBirth: '2023-07-28',
      assessmentDate: '2026-07-28',
      weight: '40',
      weightOunces: '0',
      weightUnit: 'kg',
      lengthHeight: '85',
      measurementMode: 'standing',
    })

    expect(result.plausibility.hasFlaggedValues).toBe(true)
    expect(result.plausibility.flaggedIndicators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: 'weight-for-length-height',
        }),
      ]),
    )
  })

  it('calcula un caso extremo de poco más de un año con 12 lb y 62.5 cm', async () => {
    const result = await evaluateNutrition({
      sex: 'male',
      dateOfBirth: '2025-06-15',
      assessmentDate: '2026-07-28',
      weight: '12',
      weightOunces: '0',
      weightUnit: 'lb',
      lengthHeight: '62.5',
      measurementMode: 'lying',
    })

    expect(result.measurements.weight).toBeCloseTo(5.44, 2)
    expect(result.measurements.adjustedLengthHeight).toBe(62.5)
    expect(result.indicators).toHaveLength(3)
    expect(result.plausibility.hasFlaggedValues).toBe(true)
    expect(result.plausibility.flaggedIndicators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: 'length-height-for-age',
          zScore: expect.any(Number),
        }),
      ]),
    )
  })
})
