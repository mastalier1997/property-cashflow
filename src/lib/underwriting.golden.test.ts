// Phase 0 characterization: locks in today's mock-math output for all 5 cases before
// Phase 1 swaps in the real tested domain engine. A failing snapshot here during Phase 1
// is expected — diff it against the ADR's list of intentional corrections (land share,
// ImmoESt, annualized tax) rather than treating every red line as a regression.
import { describe, it, expect } from 'vitest';
import { allCases, KASE_ORDER, calc, hold, rules, chart } from './underwriting';

describe('golden: mock domain math per case', () => {
	const cases = allCases();

	for (const id of KASE_ORDER) {
		const { f, a, market } = cases[id];

		it(`${id}: calc()`, () => {
			expect(calc(f, a)).toMatchSnapshot();
		});

		it(`${id}: hold()`, () => {
			const c = calc(f, a);
			expect(hold(f, a, c)).toMatchSnapshot();
		});

		it(`${id}: rules()`, () => {
			const c = calc(f, a);
			expect(rules(f, a, c)).toMatchSnapshot();
		});

		it(`${id}: chart() sweeping price`, () => {
			const c = calc(f, a);
			expect(chart(f, a, c, 'price', market, true)).toMatchSnapshot();
		});

		it(`${id}: chart() sweeping rent`, () => {
			const c = calc(f, a);
			expect(chart(f, a, c, 'rent', market, true)).toMatchSnapshot();
		});
	}
});
