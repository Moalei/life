import type { Settings } from '../types'

/**
 * Regional defaults for a first run, picked from the device's language and region.
 * Everything here can be changed in Settings → Region & units.
 */

const REGION_CURRENCY: Record<string, string> = {
  US: 'USD', PR: 'USD', EC: 'USD', SV: 'USD', PA: 'USD',
  CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', CH: 'CHF', LI: 'CHF',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', UA: 'UAH', TR: 'TRY',
  IL: 'ILS', AE: 'AED', SA: 'SAR', EG: 'EGP', ZA: 'ZAR', NG: 'NGN', KE: 'KES',
  IN: 'INR', PK: 'PKR', BD: 'BDT', LK: 'LKR', CN: 'CNY', HK: 'HKD', TW: 'TWD', JP: 'JPY', KR: 'KRW',
  SG: 'SGD', MY: 'MYR', TH: 'THB', ID: 'IDR', PH: 'PHP', VN: 'VND',
  BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN',
  // the euro area
  AT: 'EUR', BE: 'EUR', BG: 'EUR', CY: 'EUR', DE: 'EUR', EE: 'EUR', ES: 'EUR', FI: 'EUR', FR: 'EUR', GR: 'EUR', HR: 'EUR',
  IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR', LV: 'EUR', MT: 'EUR', NL: 'EUR', PT: 'EUR', SI: 'EUR', SK: 'EUR',
}

/** Currencies offered in Settings (anything already chosen is always kept in the list too) */
export const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'JPY', 'CNY', 'HKD', 'TWD', 'KRW', 'SGD', 'INR', 'PKR', 'BDT', 'LKR',
  'MYR', 'THB', 'IDR', 'PHP', 'VND', 'SEK', 'NOK', 'DKK', 'ISK', 'PLN', 'CZK', 'HUF', 'RON', 'UAH', 'TRY', 'ILS', 'AED',
  'SAR', 'EGP', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN', 'ARS', 'CLP', 'COP', 'PEN',
]

/** "US Dollar", in the device's language where the browser knows it */
export const currencyName = (code: string): string => {
  try {
    return new Intl.DisplayNames(undefined, { type: 'currency' }).of(code) ?? code
  } catch {
    return code
  }
}

const locale = (): Intl.Locale | undefined => {
  try {
    const tag = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en-US'
    return new Intl.Locale(tag)
  } catch {
    return undefined
  }
}

export const regionCode = (): string => {
  const l = locale()
  try {
    return (l?.region ?? l?.maximize().region ?? 'US').toUpperCase()
  } catch {
    return 'US'
  }
}

const SUNDAY_FIRST = ['US', 'CA', 'MX', 'BR', 'JP', 'IL', 'IN', 'KR', 'PH', 'ZA', 'TW', 'HK', 'SA', 'CO', 'PE', 'AR', 'PR']
const SATURDAY_FIRST = ['AF', 'BH', 'DJ', 'DZ', 'EG', 'IQ', 'IR', 'JO', 'KW', 'LY', 'OM', 'QA', 'SD', 'SY']

/** 0 = Sunday, 1 = Monday, 6 = Saturday */
export const regionWeekStart = (): 0 | 1 | 6 => {
  const l = locale() as unknown as { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } } | undefined
  let first: number | undefined
  try {
    first = (l?.getWeekInfo?.() ?? l?.weekInfo)?.firstDay
  } catch {
    first = undefined
  }
  if (first === 7) return 0
  if (first === 6) return 6
  if (first === 1) return 1
  const r = regionCode()
  return SATURDAY_FIRST.includes(r) ? 6 : SUNDAY_FIRST.includes(r) ? 0 : 1
}

export type RegionDefaults = Pick<Settings, 'currency' | 'weekStart' | 'clock' | 'weightUnit' | 'distanceUnit'>

export const regionDefaults = (): RegionDefaults => {
  const r = regionCode()
  return {
    currency: REGION_CURRENCY[r] ?? 'USD',
    weekStart: regionWeekStart(),
    clock: 'auto',
    weightUnit: ['US', 'LR', 'MM'].includes(r) ? 'lb' : 'kg',
    distanceUnit: ['US', 'GB', 'LR', 'MM'].includes(r) ? 'mi' : 'km',
  }
}
