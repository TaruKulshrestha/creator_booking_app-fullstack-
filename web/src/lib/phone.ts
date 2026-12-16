export interface Country {
  code: string;
  name: string;
  dial: string;
  flag: string;
  /** national number length range */
  min: number;
  max: number;
  pattern?: RegExp;
}

export const COUNTRIES: Country[] = [
  { code: 'IN', name: 'India', dial: '+91', flag: '🇮🇳', min: 10, max: 10, pattern: /^[6-9]\d{9}$/ },
  { code: 'US', name: 'United States', dial: '+1', flag: '🇺🇸', min: 10, max: 10 },
  { code: 'GB', name: 'United Kingdom', dial: '+44', flag: '🇬🇧', min: 10, max: 10 },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971', flag: '🇦🇪', min: 9, max: 9 },
  { code: 'SG', name: 'Singapore', dial: '+65', flag: '🇸🇬', min: 8, max: 8 },
  { code: 'AU', name: 'Australia', dial: '+61', flag: '🇦🇺', min: 9, max: 9 },
  { code: 'CA', name: 'Canada', dial: '+1', flag: '🇨🇦', min: 10, max: 10 },
];

export function isValidNational(country: Country, digits: string) {
  if (digits.length < country.min || digits.length > country.max) return false;
  return country.pattern ? country.pattern.test(digits) : /^\d+$/.test(digits);
}

export const toE164 = (country: Country, digits: string) => `${country.dial}${digits}`;
