import { describe, expect, it } from 'vitest'
import {
  differenceInCompletedMonths,
  differenceInDays,
  parseDateInput,
} from './dates.js'
import {
  __testing,
  adjustLengthHeight,
  evaluateNutrition,
  kilogramsToPoundsAndOunces,
  normalizeLengthForAge,
  poundsAndOuncesToKilograms,
  validateAssessment,
  weightToKg,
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

  it.each([
    ['cumple exactamente un año', '2025-08-02', '2026-08-02', 12, 365],
    ['está un día antes de cumplir un año', '2025-08-02', '2026-08-01', 11, 364],
    ['está varios días después de cumplir un año', '2025-08-02', '2026-08-17', 12, 380],
    ['cumple exactamente un nuevo mes', '2025-01-15', '2026-02-15', 13, 396],
    ['está un día antes de completar un nuevo mes', '2025-01-15', '2026-02-14', 12, 395],
    ['es menor de un mes', '2026-08-02', '2026-08-17', 0, 15],
    ['tiene varios años', '2023-08-02', '2026-08-02', 36, 1096],
  ])(
    'calcula meses calendario sin alterar los días cuando %s',
    (_scenario, birthValue, assessmentValue, expectedMonths, expectedDays) => {
      const birth = parseDateInput(birthValue)
      const assessment = parseDateInput(assessmentValue)

      expect(differenceInCompletedMonths(birth, assessment)).toBe(expectedMonths)
      expect(differenceInDays(birth, assessment)).toBe(expectedDays)
    },
  )

  it.each([
    ['2024-02-29', '2025-02-28', 11],
    ['2024-02-29', '2025-03-01', 12],
    ['2025-01-31', '2025-02-28', 0],
    ['2025-01-31', '2025-03-30', 1],
    ['2025-01-31', '2025-03-31', 2],
    ['2025-04-30', '2025-05-29', 0],
    ['2025-04-30', '2025-05-30', 1],
  ])(
    'respeta meses bisiestos y nacimientos al final de mes: %s → %s',
    (birthValue, assessmentValue, expected) => {
      const birth = parseDateInput(birthValue)
      const assessment = parseDateInput(assessmentValue)

      expect(differenceInCompletedMonths(birth, assessment)).toBe(expected)
    },
  )

  it.each([
    ['2026-09-25', 16],
    ['2026-09-26', 17],
    ['2026-09-27', 17],
  ])('calcula la frontera mensual MSPAS el %s', (assessmentValue, expected) => {
    expect(
      differenceInCompletedMonths(
        parseDateInput('2025-04-26'),
        parseDateInput(assessmentValue),
      ),
    ).toBe(expected)
  })
})

describe('ajuste por posición', () => {
  it('suma 0.7 cm si un menor de 2 años fue medido de pie', () => {
    expect(adjustLengthHeight(75, 12, 'standing')).toMatchObject({
      adjusted: 75.7,
      correction: 0.7,
      expectedMode: 'lying',
    })
  })

  it('resta 0.7 cm si un mayor de 2 años fue medido acostado', () => {
    expect(adjustLengthHeight(90, 29, 'lying')).toMatchObject({
      adjusted: 89.3,
      correction: -0.7,
      expectedMode: 'standing',
    })
  })

  it.each([
    [23, 'lying', 80, 'length', 80, 0],
    [23, 'standing', 80, 'length', 80.7, 0.7],
    [24, 'standing', 80, 'height', 80, 0],
    [24, 'lying', 80, 'height', 79.3, -0.7],
  ])(
    'normaliza el cambio de referencia a los %i meses en posición %s',
    (completedMonths, position, measuredValue, referenceType, value, adjustedBy) => {
      expect(
        normalizeLengthForAge({ completedMonths, position, measuredValue }),
      ).toMatchObject({ referenceType, value, adjustedBy })
    },
  )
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
  it('mantiene los puntajes OMS del caso de 71 cm al corregir la edad visual', async () => {
    const result = await evaluateNutrition({
      sex: 'male',
      dateOfBirth: '2025-08-02',
      assessmentDate: '2026-08-02',
      weight: '8',
      weightOunces: '0',
      weightUnit: 'kg',
      lengthHeight: '71',
      measurementMode: 'lying',
    })

    expect(result.age).toMatchObject({
      days: 365,
      months: 12,
      formatted: '1 año',
    })
    expect(
      result.indicators.map(({ key, zScore, percentile, classification }) => ({
        key,
        zScore,
        percentile,
        classification: classification.shortLabel,
      })),
    ).toEqual([
      {
        key: 'weight-for-length-height',
        zScore: -0.9581888484598131,
        percentile: 16.9,
        classification: 'Normal',
      },
      {
        key: 'length-height-for-age',
        zScore: -1.9983119250702739,
        percentile: 2.3,
        classification: 'Talla adecuada',
      },
      {
        key: 'weight-for-age',
        zScore: -1.7040403111511992,
        percentile: 4.4,
        classification: 'Peso adecuado',
      },
    ])
    expect(result.bmiIndicator).toMatchObject({
      zScore: -0.7181928478259277,
      percentile: 23.6,
      classification: {
        shortLabel: 'Normal',
      },
    })
  })

  it('aplica la conversión operacional MSPAS sin redondear el peso interno', () => {
    expect(weightToKg({ unit: 'lb', pounds: 12, ounces: 0 })).toBe(12 / 2.2)
    expect(poundsAndOuncesToKilograms(12, 0)).toBe(12 / 2.2)
    expect(weightToKg({ unit: 'kg', kilograms: 5.456789 })).toBe(5.456789)
  })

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

    expect(result.measurements.weight).toBe(5.45)
    expect(result.measurements.weightRaw).toBe(12 / 2.2)
    expect(result.measurements.adjustedLengthHeight).toBe(62.5)
    expect(result.indicators).toHaveLength(3)
    expect(result.plausibility.hasFlaggedValues).toBe(false)
    expect(result.indicators[1].classification.shortLabel).toBe('Retardo severo')
  })

  it.each(['2026-09-07', '2026-09-18'])(
    'reproduce el caso MSPAS con evaluación el %s',
    async (assessmentDate) => {
      const result = await evaluateNutrition({
        sex: 'male',
        dateOfBirth: '2025-04-26',
        assessmentDate,
        weight: '12',
        weightOunces: '0',
        weightUnit: 'lb',
        lengthHeight: '63.5',
        measurementMode: 'lying',
      })
      const byKey = Object.fromEntries(
        result.indicators.map((indicator) => [indicator.key, indicator]),
      )
      expect(result.age.months).toBe(16)
      expect(result.measurements.weight).toBe(5.45)
      expect(result.measurements.weightRaw).toBe(12 / 2.2)
      expect(byKey['weight-for-length-height'].classification.shortLabel).toBe(
        'DA moderada',
      )
      expect(byKey['length-height-for-age'].classification.shortLabel).toBe(
        'Retardo severo',
      )
      expect(byKey['weight-for-age'].classification.shortLabel).toBe(
        'Bajo peso severo',
      )
      expect(byKey['weight-for-length-height'].zScore).toBeCloseTo(
        -2.9777471891956426,
        12,
      )
      expect(byKey['length-height-for-age'].zScore).toBeCloseTo(
        -6.466200168048848,
        12,
      )
      expect(byKey['weight-for-age'].zScore).toBeCloseTo(-5.3468355565397125, 12)
    },
  )

  it('mantiene P/L independiente de la fecha de evaluación', async () => {
    const base = {
      sex: 'male',
      dateOfBirth: '2025-04-26',
      weight: '12',
      weightOunces: '0',
      weightUnit: 'lb',
      lengthHeight: '63.5',
      measurementMode: 'lying',
    }
    const [first, second] = await Promise.all([
      evaluateNutrition({ ...base, assessmentDate: '2026-09-07' }),
      evaluateNutrition({ ...base, assessmentDate: '2026-09-18' }),
    ])
    const acuteZ = (result) =>
      result.indicators.find(({ key }) => key === 'weight-for-length-height').zScore

    expect(acuteZ(first)).toBe(acuteZ(second))
  })
})
