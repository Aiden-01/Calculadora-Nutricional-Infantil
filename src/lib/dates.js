const DAY_MS = 86_400_000

export function parseDateInput(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}

export function differenceInDays(start, end) {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.floor((endUtc - startUtc) / DAY_MS)
}

export function getCompletedMonths(start, end) {
  let months =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth())

  // The matching day of the month must be reached before that month is complete.
  if (end.getDate() < start.getDate()) months -= 1

  return months
}

// Kept as an alias for callers that used the previous name.
export const differenceInCompletedMonths = getCompletedMonths

export function isBeforeFifthBirthday(dateOfBirth, assessmentDate) {
  const fifthBirthday = new Date(
    dateOfBirth.getFullYear() + 5,
    dateOfBirth.getMonth(),
    dateOfBirth.getDate(),
  )

  return assessmentDate < fifthBirthday
}

export function formatAge(dateOfBirth, assessmentDate) {
  let years = assessmentDate.getFullYear() - dateOfBirth.getFullYear()
  let months = assessmentDate.getMonth() - dateOfBirth.getMonth()
  let days = assessmentDate.getDate() - dateOfBirth.getDate()

  if (days < 0) {
    const previousMonthDays = new Date(
      assessmentDate.getFullYear(),
      assessmentDate.getMonth(),
      0,
    ).getDate()
    days += previousMonthDays
    months -= 1
  }

  if (months < 0) {
    months += 12
    years -= 1
  }

  const parts = []
  if (years > 0) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`)
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`)
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`)

  return parts.join(', ')
}

export function todayInputValue() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
