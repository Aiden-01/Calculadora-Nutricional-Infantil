import { loadTable, lookupLms, normalCdf } from '@pedi-growth/core'
import {
  differenceInDays,
  formatAge,
  isBeforeFifthBirthday,
  parseDateInput,
  todayInputValue,
} from './dates.js'

const KILOGRAMS_PER_POUND = 0.45359237

const INDICATORS = {
  ACUTE: 'weight-for-length-height',
  HEIGHT_AGE: 'length-height-for-age',
  WEIGHT_AGE: 'weight-for-age',
  BMI_AGE: 'bmi-for-age',
}

const PLAUSIBILITY_LIMITS = {
  [INDICATORS.ACUTE]: { min: -5, max: 5 },
  [INDICATORS.HEIGHT_AGE]: { min: -6, max: 6 },
  [INDICATORS.WEIGHT_AGE]: { min: -6, max: 5 },
  [INDICATORS.BMI_AGE]: { min: -5, max: 5 },
}

export function convertWeight(value, fromUnit, toUnit) {
  const numericValue = Number(value)
  if (
    !Number.isFinite(numericValue) ||
    !['kg', 'lb'].includes(fromUnit) ||
    !['kg', 'lb'].includes(toUnit)
  ) {
    return Number.NaN
  }

  if (fromUnit === toUnit) return numericValue
  return fromUnit === 'kg'
    ? numericValue / KILOGRAMS_PER_POUND
    : numericValue * KILOGRAMS_PER_POUND
}

export function poundsAndOuncesToKilograms(pounds, ounces = 0) {
  const numericPounds = Number(pounds)
  const numericOunces = Number(ounces)
  if (!Number.isFinite(numericPounds) || !Number.isFinite(numericOunces)) {
    return Number.NaN
  }

  return (numericPounds + numericOunces / 16) * KILOGRAMS_PER_POUND
}

export function kilogramsToPoundsAndOunces(kilograms) {
  const numericKilograms = Number(kilograms)
  if (!Number.isFinite(numericKilograms)) {
    return { pounds: Number.NaN, ounces: Number.NaN }
  }

  const totalOunces = Math.round(convertWeight(numericKilograms, 'kg', 'lb') * 16)
  return {
    pounds: Math.floor(totalOunces / 16),
    ounces: totalOunces % 16,
  }
}

function weightInKilograms(values) {
  const unit = values.weightUnit || 'kg'
  return unit === 'lb'
    ? poundsAndOuncesToKilograms(values.weight, values.weightOunces)
    : convertWeight(values.weight, 'kg', 'kg')
}

function createValidationError(errors, message = 'Hay datos pendientes de revisar.') {
  const validationError = new Error(message)
  validationError.validationErrors = errors
  return validationError
}

function computePreciseZScore(measurement, { L, M, S }) {
  let zScore =
    Math.abs(L) < 1e-10
      ? Math.log(measurement / M) / S
      : ((measurement / M) ** L - 1) / (L * S)

  if (Math.abs(zScore) > 3) {
    const valueAtDeviation = (deviation) =>
      Math.abs(L) < 1e-10
        ? M * Math.exp(S * deviation)
        : M * (1 + L * S * deviation) ** (1 / L)

    const positive3 = valueAtDeviation(3)
    const positive2 = valueAtDeviation(2)
    const negative3 = valueAtDeviation(-3)
    const negative2 = valueAtDeviation(-2)

    zScore =
      zScore > 3
        ? 3 + (measurement - positive3) / (positive3 - positive2)
        : -3 + (measurement - negative3) / (negative2 - negative3)
  }

  return zScore
}

async function calculateWhoZScore({ tableName, index, measurement }) {
  const table = await loadTable(tableName)
  const lms = lookupLms(table, index)
  if (!lms) return null

  const zScore = computePreciseZScore(measurement, lms)
  if (!Number.isFinite(zScore)) return null

  return {
    zScore,
    percentile: Math.round(normalCdf(zScore) * 1000) / 10,
  }
}

export function validateAssessment(values) {
  const errors = {}
  const dateOfBirthIsEmpty = !String(values.dateOfBirth ?? '').trim()
  const assessmentDateIsEmpty = !String(values.assessmentDate ?? '').trim()
  const weightIsEmpty = !String(values.weight ?? '').trim()
  const weightOuncesIsEmpty = !String(values.weightOunces ?? '').trim()
  const lengthHeightIsEmpty = !String(values.lengthHeight ?? '').trim()
  const dateOfBirth = parseDateInput(values.dateOfBirth)
  const assessmentDate = parseDateInput(values.assessmentDate)
  const today = parseDateInput(todayInputValue())
  const weightUnit = values.weightUnit || 'kg'
  const weight = weightInKilograms(values)
  const pounds = Number(values.weight)
  const ounces = Number(values.weightOunces)
  const lengthHeight = Number(values.lengthHeight)

  if (!['male', 'female'].includes(values.sex)) {
    errors.sex = 'Selecciona el sexo registrado al nacer.'
  }

  if (dateOfBirthIsEmpty) {
    errors.dateOfBirth = 'La fecha de nacimiento es obligatoria.'
  } else if (!dateOfBirth) {
    errors.dateOfBirth = 'Ingresa una fecha de nacimiento válida.'
  }

  if (assessmentDateIsEmpty) {
    errors.assessmentDate = 'La fecha de evaluación es obligatoria.'
  } else if (!assessmentDate) {
    errors.assessmentDate = 'Ingresa una fecha de evaluación válida.'
  }

  if (dateOfBirth && assessmentDate) {
    if (assessmentDate < dateOfBirth) {
      errors.assessmentDate = 'La evaluación no puede ser anterior al nacimiento.'
    } else if (today && assessmentDate > today) {
      errors.assessmentDate = 'La evaluación no puede tener una fecha futura.'
    } else if (!isBeforeFifthBirthday(dateOfBirth, assessmentDate)) {
      errors.dateOfBirth = 'Esta versión está diseñada para niños y niñas menores de 5 años.'
    }
  }

  if (!['kg', 'lb'].includes(weightUnit)) {
    errors.weightUnit = 'Selecciona kilogramos o libras.'
  } else if (weightIsEmpty) {
    errors.weight = 'El peso es obligatorio.'
  } else if (weightUnit === 'lb' && (!Number.isInteger(pounds) || pounds < 0)) {
    errors.weight = 'Ingresa las libras como número entero; usa el campo de onzas.'
  } else if (weightUnit === 'lb' && weightOuncesIsEmpty) {
    errors.weightOunces = 'Las onzas son obligatorias; usa 0 si no hay onzas adicionales.'
  } else if (
    weightUnit === 'lb' &&
    (!Number.isInteger(ounces) || ounces < 0 || ounces > 15)
  ) {
    errors.weightOunces = 'Ingresa onzas enteras entre 0 y 15.'
  } else if (!Number.isFinite(weight) || weight <= 0) {
    errors.weight = 'Ingresa un peso válido mayor que cero.'
  } else if (weight < 0.5 || weight > 60) {
    errors.weight = 'El peso está fuera del rango admitido; confirma el valor y la unidad.'
  }

  if (lengthHeightIsEmpty) {
    errors.lengthHeight = 'La longitud o talla es obligatoria.'
  } else if (!Number.isFinite(lengthHeight) || lengthHeight <= 0) {
    errors.lengthHeight = 'Ingresa una longitud o talla válida mayor que cero.'
  } else if (lengthHeight < 30 || lengthHeight > 130) {
    errors.lengthHeight = 'La longitud o talla está fuera del rango admitido.'
  }

  if (!['lying', 'standing'].includes(values.measurementMode)) {
    errors.measurementMode = 'Selecciona cómo se realizó la medición.'
  }

  return errors
}

export function expectedMeasurementMode(ageInDays) {
  return ageInDays < 731 ? 'lying' : 'standing'
}

export function adjustLengthHeight(lengthHeight, ageInDays, measurementMode) {
  const expectedMode = expectedMeasurementMode(ageInDays)

  if (expectedMode === measurementMode) {
    return { adjusted: lengthHeight, correction: 0, expectedMode }
  }

  const correction = expectedMode === 'lying' ? 0.7 : -0.7
  return {
    adjusted: Math.round((lengthHeight + correction) * 10) / 10,
    correction,
    expectedMode,
  }
}

function classifyAcute(zScore) {
  if (zScore < -3) {
    return {
      label: 'Desnutrición aguda severa',
      shortLabel: 'DA severa',
      tone: 'critical',
      description: 'Peso para la longitud/talla por debajo de −3 DE.',
    }
  }
  if (zScore < -2) {
    return {
      label: 'Desnutrición aguda moderada',
      shortLabel: 'DA moderada',
      tone: 'danger',
      description: 'Peso para la longitud/talla entre −3 y −2 DE.',
    }
  }
  if (zScore <= 1) {
    return {
      label: 'Estado nutricional normal',
      shortLabel: 'Normal',
      tone: 'healthy',
      description: 'Peso para la longitud/talla entre −2 y +1 DE.',
    }
  }
  if (zScore <= 2) {
    return {
      label: 'Riesgo de sobrepeso',
      shortLabel: 'Riesgo de sobrepeso',
      tone: 'warning',
      description: 'Peso para la longitud/talla por encima de +1 y hasta +2 DE.',
    }
  }
  if (zScore <= 3) {
    return {
      label: 'Sobrepeso',
      shortLabel: 'Sobrepeso',
      tone: 'warning',
      description: 'Peso para la longitud/talla por encima de +2 y hasta +3 DE.',
    }
  }
  return {
    label: 'Obesidad',
    shortLabel: 'Obesidad',
    tone: 'danger',
    description: 'Peso para la longitud/talla por encima de +3 DE.',
  }
}

function classifyHeightAge(zScore) {
  if (zScore < -3) {
    return {
      label: 'Retardo de crecimiento severo',
      shortLabel: 'Retardo severo',
      tone: 'critical',
      description: 'Longitud/talla para la edad por debajo de −3 DE.',
    }
  }
  if (zScore < -2) {
    return {
      label: 'Retardo de crecimiento moderado',
      shortLabel: 'Retardo moderado',
      tone: 'danger',
      description: 'Longitud/talla para la edad entre −3 y −2 DE.',
    }
  }
  return {
    label: 'Longitud/talla adecuada para la edad',
    shortLabel: 'Talla adecuada',
    tone: 'healthy',
    description: 'Longitud/talla para la edad igual o superior a −2 DE.',
  }
}

function classifyWeightAge(zScore) {
  if (zScore < -3) {
    return {
      label: 'Bajo peso severo para la edad',
      shortLabel: 'Bajo peso severo',
      tone: 'critical',
      description: 'Peso para la edad por debajo de −3 DE.',
    }
  }
  if (zScore < -2) {
    return {
      label: 'Bajo peso para la edad',
      shortLabel: 'Bajo peso',
      tone: 'danger',
      description: 'Peso para la edad entre −3 y −2 DE.',
    }
  }
  if (zScore <= 2) {
    return {
      label: 'Peso adecuado para la edad',
      shortLabel: 'Peso adecuado',
      tone: 'healthy',
      description: 'Peso para la edad entre −2 y +2 DE.',
    }
  }
  return {
    label: 'Peso elevado para la edad',
    shortLabel: 'Peso elevado',
    tone: 'warning',
    description: 'Peso para la edad por encima de +2 DE; no diagnostica sobrepeso por sí solo.',
  }
}

function createIndicator(result, metadata, classification) {
  if (!result) return null

  const limits = PLAUSIBILITY_LIMITS[metadata.key]
  return {
    ...metadata,
    zScore: result.zScore,
    percentile: result.percentile,
    classification: classification(result.zScore),
    implausible: result.zScore < limits.min || result.zScore > limits.max,
  }
}

export async function evaluateNutrition(values) {
  const errors = validateAssessment(values)
  if (Object.keys(errors).length > 0) {
    throw createValidationError(errors)
  }

  const dateOfBirth = parseDateInput(values.dateOfBirth)
  const assessmentDate = parseDateInput(values.assessmentDate)
  const ageInDays = differenceInDays(dateOfBirth, assessmentDate)
  const weight = weightInKilograms(values)
  const measuredLengthHeight = Number(values.lengthHeight)
  const adjustment = adjustLengthHeight(
    measuredLengthHeight,
    ageInDays,
    values.measurementMode,
  )
  const lengthHeight = adjustment.adjusted
  const bmi = weight / (lengthHeight / 100) ** 2
  const sex = values.sex
  const sexKey = sex === 'male' ? 'boys' : 'girls'
  const acuteTable = ageInDays < 731 ? `wfl-${sexKey}` : `wfh-${sexKey}`

  const [acuteResult, heightAgeResult, weightAgeResult, bmiAgeResult] = await Promise.all([
    calculateWhoZScore({
      tableName: acuteTable,
      index: lengthHeight,
      measurement: weight,
    }),
    calculateWhoZScore({
      tableName: `lhfa-${sexKey}-0-5`,
      index: ageInDays,
      measurement: lengthHeight,
    }),
    calculateWhoZScore({
      tableName: `wfa-${sexKey}-0-5`,
      index: ageInDays,
      measurement: weight,
    }),
    calculateWhoZScore({
      tableName: `bfa-${sexKey}-0-5`,
      index: ageInDays,
      measurement: bmi,
    }),
  ])

  const indicators = [
    createIndicator(
      acuteResult,
      {
        key: INDICATORS.ACUTE,
        name: ageInDays < 731 ? 'Peso para longitud' : 'Peso para talla',
        abbreviation: ageInDays < 731 ? 'P/L' : 'P/T',
        meaning: 'Estado nutricional actual',
      },
      classifyAcute,
    ),
    createIndicator(
      heightAgeResult,
      {
        key: INDICATORS.HEIGHT_AGE,
        name: ageInDays < 731 ? 'Longitud para edad' : 'Talla para edad',
        abbreviation: ageInDays < 731 ? 'L/E' : 'T/E',
        meaning: 'Crecimiento longitudinal',
      },
      classifyHeightAge,
    ),
    createIndicator(
      weightAgeResult,
      {
        key: INDICATORS.WEIGHT_AGE,
        name: 'Peso para edad',
        abbreviation: 'P/E',
        meaning: 'Crecimiento y peso global',
      },
      classifyWeightAge,
    ),
  ].filter(Boolean)

  const bmiIndicator = createIndicator(
    bmiAgeResult,
    {
      key: INDICATORS.BMI_AGE,
      name: 'IMC para edad',
      abbreviation: 'IMC/E',
      meaning: 'Indicador complementario',
    },
    classifyAcute,
  )

  const acuteIndicator = indicators.find((indicator) => indicator.key === INDICATORS.ACUTE)
  const heightAgeIndicator = indicators.find(
    (indicator) => indicator.key === INDICATORS.HEIGHT_AGE,
  )
  const weightAgeIndicator = indicators.find(
    (indicator) => indicator.key === INDICATORS.WEIGHT_AGE,
  )
  const plausibilityErrors = {}

  if (heightAgeIndicator?.implausible) {
    plausibilityErrors.lengthHeight =
      'La longitud o talla no es compatible con la edad ingresada. Confirma la medición.'
  }

  if (weightAgeIndicator?.implausible) {
    plausibilityErrors.weight =
      'El peso no es compatible con la edad ingresada. Confirma el valor y la unidad.'
  }

  if (acuteIndicator?.implausible || bmiIndicator?.implausible) {
    const combinationMessage =
      'La combinación de peso y longitud/talla está fuera de los límites de plausibilidad OMS.'
    plausibilityErrors.weight = combinationMessage
    plausibilityErrors.lengthHeight = combinationMessage
  }

  if (Object.keys(plausibilityErrors).length > 0) {
    throw createValidationError(
      plausibilityErrors,
      'Las mediciones están fuera de los límites de plausibilidad OMS.',
    )
  }

  const imperialWeight = kilogramsToPoundsAndOunces(weight)

  return {
    age: {
      days: ageInDays,
      months: Math.floor(ageInDays / 30.4375),
      formatted: formatAge(dateOfBirth, assessmentDate),
    },
    measurements: {
      weight: Math.round(weight * 100) / 100,
      weightPounds: imperialWeight.pounds,
      weightOunces: imperialWeight.ounces,
      measuredLengthHeight,
      adjustedLengthHeight: lengthHeight,
      adjustment,
      bmi: Math.round(bmi * 100) / 100,
      mode: values.measurementMode,
    },
    indicators,
    bmiIndicator,
    acuteAvailable: Boolean(acuteResult),
  }
}

export const __testing = {
  classifyAcute,
  classifyHeightAge,
  classifyWeightAge,
  computePreciseZScore,
}
