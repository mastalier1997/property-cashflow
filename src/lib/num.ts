/**
 * German input ("1.250.000,50") plus a decimal point ("3.9"). Without a comma, dots are thousands
 * separators only in a properly grouped number; otherwise a single dot is the decimal point.
 * `thousands: false` is for small values such as rates, where "3.125" means 3,125.
 */
export function parseNum(t: string, thousands = true): number | null {
	let v = String(t).replace(/\s/g, '').replace(/\.+$/, '');
	const grouped = thousands && /^[-+]?[1-9]\d{0,2}(\.\d{3})+(?![\d.])/.test(v);
	const decimalPoint = !v.includes(',') && v.split('.').length === 2 && !grouped;
	if (!decimalPoint) v = v.replace(/\./g, '');
	v = v.replace(',', '.');
	if (v === '') return null;
	const n = parseFloat(v);
	return isNaN(n) ? null : n;
}

/** Text for a number input. Decimal comma, so parseNum can't read 3.125 back as 3125. */
export function numText(v: unknown): string {
	return String(v ?? '').replace('.', ',');
}
