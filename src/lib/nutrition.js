import { loadTable, lookupLms, normalCdf } from '@pedi-growth/core'
import {
  differenceInDays,
  formatAge,
  getCompletedMonths,
  isBeforeFifthBirthday,
  parseDateInput,
  todayInputValue,
} from './dates.js'

const KILOGRAMS_PER_POUND = 0.45359237
const POUNDS_PER_KILOGRAM_MSPAS = 2.2
const DAYS_PER_WHO_MONTH = 30.4375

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
  return weightToKg({ unit: 'lb', pounds, ounces })
}

export function weightToKg({ unit, kilograms, pounds, ounces = 0 }) {
  if (unit === 'kg') {
    const numericKilograms = Number(kilograms)
    return Number.isFinite(numericKilograms) ? numericKilograms : Number.NaN
  }

  if (unit !== 'lb') return Number.NaN

  const numericPounds = Number(pounds)
  const numericOunces = Number(ounces)
  if (!Number.isFinite(numericPounds) || !Number.isFinite(numericOunces)) {
    return Number.NaN
  }

  // MSPAS Guatemala operationally uses 1 kg = 2.2 lb. Dividing by 2.2,
  // rather than multiplying by the SI factor, matches its clinical cutoffs.
  return (numericPounds + numericOunces / 16) / POUNDS_PER_KILOGRAM_MSPAS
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
  return weightToKg({
    unit,
    kilograms: values.weight,
    pounds: values.weight,
    ounces: values.weightOunces,
  })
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

export function expectedMeasurementMode(completedMonths) {
  return completedMonths < 24 ? 'lying' : 'standing'
}

export function normalizeLengthForAge({ completedMonths, measuredValue, position }) {
  const expectedMode = expectedMeasurementMode(completedMonths)
  const referenceType = expectedMode === 'lying' ? 'length' : 'height'

  if (expectedMode === position) {
    return {
      adjusted: measuredValue,
      value: measuredValue,
      correction: 0,
      adjustedBy: 0,
      wasAdjusted: false,
      expectedMode,
      referenceType,
    }
  }

  const correction = expectedMode === 'lying' ? 0.7 : -0.7
  return {
    adjusted: measuredValue + correction,
    value: measuredValue + correction,
    correction,
    adjustedBy: correction,
    wasAdjusted: true,
    expectedMode,
    referenceType,
  }
}

export function adjustLengthHeight(lengthHeight, completedMonths, measurementMode) {
  return normalizeLengthForAge({
    completedMonths,
    measuredValue: lengthHeight,
    position: measurementMode,
  })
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
  const completedMonths = getCompletedMonths(dateOfBirth, assessmentDate)
  const ageIndex = completedMonths * DAYS_PER_WHO_MONTH
  const weight = weightInKilograms(values)
  const measuredLengthHeight = Number(values.lengthHeight)
  const adjustment = normalizeLengthForAge({
    completedMonths,
    measuredValue: measuredLengthHeight,
    position: values.measurementMode,
  })
  const lengthHeight = adjustment.adjusted
  const bmi = weight / (lengthHeight / 100) ** 2
  const sex = values.sex
  const sexKey = sex === 'male' ? 'boys' : 'girls'
  const acuteTable = adjustment.referenceType === 'length' ? `wfl-${sexKey}` : `wfh-${sexKey}`

  const [acuteResult, heightAgeResult, weightAgeResult, bmiAgeResult] = await Promise.all([
    calculateWhoZScore({
      tableName: acuteTable,
      index: lengthHeight,
      measurement: weight,
    }),
    calculateWhoZScore({
      tableName: `lhfa-${sexKey}-0-5`,
      index: ageIndex,
      measurement: lengthHeight,
    }),
    calculateWhoZScore({
      tableName: `wfa-${sexKey}-0-5`,
      index: ageIndex,
      measurement: weight,
    }),
    calculateWhoZScore({
      tableName: `bfa-${sexKey}-0-5`,
      index: ageIndex,
      measurement: bmi,
    }),
  ])

  const indicators = [
    createIndicator(
      acuteResult,
      {
        key: INDICATORS.ACUTE,
        name: adjustment.referenceType === 'length' ? 'Peso para longitud' : 'Peso para talla',
        abbreviation: adjustment.referenceType === 'length' ? 'P/L' : 'P/T',
        meaning: 'Estado nutricional actual',
      },
      classifyAcute,
    ),
    createIndicator(
      heightAgeResult,
      {
        key: INDICATORS.HEIGHT_AGE,
        name: adjustment.referenceType === 'length' ? 'Longitud para edad' : 'Talla para edad',
        abbreviation: adjustment.referenceType === 'length' ? 'L/E' : 'T/E',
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
  const flaggedIndicators = [
    acuteIndicator,
    heightAgeIndicator,
    weightAgeIndicator,
    bmiIndicator,
  ]
    .filter((indicator) => indicator?.implausible)
    .map(({ key, name, abbreviation, zScore }) => ({
      key,
      name,
      abbreviation,
      zScore,
    }))

  const imperialWeight =
    (values.weightUnit || 'kg') === 'lb'
      ? { pounds: Number(values.weight), ounces: Number(values.weightOunces) }
      : kilogramsToPoundsAndOunces(weight)

  return {
    age: {
      days: ageInDays,
      months: completedMonths,
      formatted: formatAge(dateOfBirth, assessmentDate),
    },
    measurements: {
      weight: Math.round(weight * 100) / 100,
      weightRaw: weight,
      weightPounds: imperialWeight.pounds,
      weightOunces: imperialWeight.ounces,
      measuredLengthHeight,
      adjustedLengthHeight: lengthHeight,
      adjustment,
      bmi: Math.round(bmi * 100) / 100,
      bmiRaw: bmi,
      mode: values.measurementMode,
    },
    indicators,
    bmiIndicator,
    acuteAvailable: Boolean(acuteResult),
    plausibility: {
      hasFlaggedValues: flaggedIndicators.length > 0,
      flaggedIndicators,
    },
  }
}

export const __testing = {
  classifyAcute,
  classifyHeightAge,
  classifyWeightAge,
  computePreciseZScore,
}
