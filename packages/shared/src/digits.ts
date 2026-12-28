const FA = '۰۱۲۳۴۵۶۷۸۹';

/** Converts Latin digits to Persian ones, for display. */
export function fa(value: string | number): string {
  const text = typeof value === 'number' ? String(value).replace('.', '٫').replace('-', '−') : value;
  return text.replace(/\d/g, (d) => FA[Number(d)]!);
}

/** Converts Persian and Arabic digits to Latin ones, for storage and parsing. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** Returns an Iranian mobile number as 09xxxxxxxxx, or null when it is not one. */
export function normalizePhone(input: string): string | null {
  const digits = toLatinDigits(input).replace(/\D/g, '');
  const local = digits.replace(/^(?:0098|98)(?=9\d{9}$)/, '0').replace(/^(?=9\d{9}$)/, '0');
  return /^09\d{9}$/.test(local) ? local : null;
}

export const fmtPhone = (phone: string) => fa(phone.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3'));

export function fmtDecimal(value: number, digits = 1): string {
  return fa(Number(value.toFixed(digits)));
}

export const fmtPercent = (ratio: number) => `${fa(Math.round(ratio * 100))}٪`;

export function fmtDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return fa(`${m}:${String(s).padStart(2, '0')}`);
}
