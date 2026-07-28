import { describe, expect, it } from 'vitest'
import { differenceInDays, parseDateInput } from './dates.js'
import {
  __testing,
  adjustLengthHeight,
  evaluateNutrition,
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
})
