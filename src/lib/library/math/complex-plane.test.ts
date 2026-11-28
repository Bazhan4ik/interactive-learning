import { describe, expect, it } from 'vitest';
import { complex, type Complex } from './complex-plane';

/** Component-wise toBeCloseTo (also treats −0 as 0). */
const expectClose = (actual: Complex, expected: Complex) => {
	expect(actual[0]).toBeCloseTo(expected[0]);
	expect(actual[1]).toBeCloseTo(expected[1]);
};

describe('complex', () => {
	it('multiplies by the definition (x + yi)(a + bi) = (xa − yb) + (xb + ya)i', () => {
		expectClose(complex.mul([2, 1], [-1, 2]), [-4, 3]);
		expectClose(complex.mul([0, 1], [0, 1]), [-1, 0]);
	});

	it('inverts with the conjugate: (2 − i)⁻¹ = (2 + i)/5', () => {
		expectClose(complex.inv([2, -1]), [0.4, 0.2]);
		expect(() => complex.inv([0, 0])).toThrow(/no inverse/);
	});

	it('divides', () => {
		expectClose(complex.div([1, 2], [3, -1]), [0.1, 0.7]);
	});

	it('takes integer powers, including negative ones', () => {
		expectClose(complex.pow([0, 1], 4), [1, 0]);
		expectClose(complex.pow([1, 1], 4), [-4, 0]);
		expectClose(complex.pow([5, 7], 0), [1, 0]);
		expectClose(complex.pow([0, 1], -1), [0, -1]);
		expect(() => complex.pow([1, 1], 0.5)).toThrow(/integer/);
	});

	it('formats in standard form with a real minus sign', () => {
		expect(complex.format([2, -1])).toBe('2 − i');
		expect(complex.format([0, 3])).toBe('3i');
		expect(complex.format([0, -1])).toBe('−i');
		expect(complex.format([-0.5, 0])).toBe('−0.5');
		expect(complex.format([-0.5, 0.8660254])).toBe('−0.5 + 0.87i');
		expect(complex.format([1e-12, -1e-12])).toBe('0');
	});
});
