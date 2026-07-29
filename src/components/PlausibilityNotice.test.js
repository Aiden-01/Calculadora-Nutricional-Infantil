import { describe, expect, it } from 'vitest'
import { formatZScore, getPlausibilityChecks } from './PlausibilityNotice.jsx'

describe('aviso de plausibilidad', () => {
  it('formatea el puntaje Z con un signo menos tipográfico', () => {
    expect(formatZScore(-6.081)).toBe('−6.08')
    expect(formatZScore(2.4)).toBe('+2.40')
  })

  it('solicita solo las verificaciones relacionadas con talla para edad', () => {
    expect(
      getPlausibilityChecks([{ key: 'length-height-for-age' }]),
    ).toEqual(['fechas', 'longitud/talla', 'técnica de medición'])
  })

  it('combina verificaciones sin repetirlas cuando hay varios indicadores', () => {
    expect(
      getPlausibilityChecks([
        { key: 'weight-for-age' },
        { key: 'weight-for-length-height' },
      ]),
    ).toEqual([
      'fechas',
      'peso',
      'unidad registrada',
      'longitud/talla',
      'técnica de medición',
    ])
  })
})
