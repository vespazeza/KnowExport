const BANGKOK_TZ = 'Asia/Bangkok'

const THAI_MONTH_ABBR = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
]

function bangkokParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory', {
    timeZone: BANGKOK_TZ,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date)

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

export function toBuddhistYear(date: Date): number {
  return bangkokParts(date).year + 543
}

export function formatThaiDate(date: Date): string {
  const { year, month, day } = bangkokParts(date)
  return `${day} ${THAI_MONTH_ABBR[month - 1]} ${year + 543}`
}

export function formatThaiTime(date: Date): string {
  const { hour, minute } = bangkokParts(date)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
