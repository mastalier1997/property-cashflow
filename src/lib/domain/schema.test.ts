import { describe, it, expect } from 'vitest';
import { FactsSchema, AssumptionsSchema } from './schema';
import { allCases, KASE_ORDER } from '../underwriting';

describe('FactsSchema / AssumptionsSchema', () => {
	const cases = allCases();

	for (const id of KASE_ORDER) {
		it(`accepts ${id}'s facts and assumptions as extracted`, () => {
			expect(FactsSchema.safeParse(cases[id].f).success).toBe(true);
			expect(AssumptionsSchema.safeParse(cases[id].a).success).toBe(true);
		});
	}

	it('rejects a non-nullable field set to null', () => {
		const bad = { ...cases.meidling.f, preis: null };
		expect(FactsSchema.safeParse(bad).success).toBe(false);
	});

	it('rejects an out-of-enum yes/no value', () => {
		const bad = { ...cases.meidling.f, lift: 'maybe' };
		expect(FactsSchema.safeParse(bad).success).toBe(false);
	});

	it('rejects assumptions missing a required field', () => {
		const { miete, ...rest } = cases.meidling.a;
		expect(AssumptionsSchema.safeParse(rest).success).toBe(false);
	});
});
