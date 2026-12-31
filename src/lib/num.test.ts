import { describe, expect, it } from 'vitest';
import { numText, parseNum } from './num';

describe('parseNum', () => {
	it.each([
		['3,9', 3.9],
		['3.9', 3.9],
		['0.35', 0.35],
		['0.350', 0.35],
		['.5', 0.5],
		['1234.5', 1234.5],
		['1234.567', 1234.567],
		['250.000', 250000],
		['250 000', 250000],
		['1.250.000', 1250000],
		['1.250.000,50', 1250000.5],
		['250.000 €', 250000],
		['250.000.-', 250000],
		['3.9%', 3.9],
		['-3.9', -3.9],
		['-3,9', -3.9],
		['-1.250', -1250],
		['', null],
		['   ', null],
		['.', null],
		['abc', null],
		['€ 3.9', null],
		['3.9.', 3.9],
		['12abc', 12]
	])('reads %j as %s', (text, expected) => {
		expect(parseNum(text)).toBe(expected);
	});
});

describe('parseNum without thousands', () => {
	it.each([
		['3.125', 3.125],
		['1.125', 1.125],
		['3,125', 3.125],
		['80', 80]
	])('reads %j as %s', (text, expected) => {
		expect(parseNum(text, false)).toBe(expected);
	});
});

describe('numText', () => {
	it.each([3.125, 1.125, 3.9, 0.35, -2.5, 0, 269000, 1250000.5, 1234.567])('round-trips %s', (n) => {
		expect(parseNum(numText(n))).toBe(n);
	});

	it('is empty for a missing value', () => {
		expect(numText(null)).toBe('');
		expect(numText(undefined)).toBe('');
	});
});
