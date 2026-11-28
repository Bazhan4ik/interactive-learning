/**
 * The complex plane, and `complex`: arithmetic on complex numbers stored as
 * points. `x + yi` is the point `[x, y]`, so complex numbers can be drawn
 * directly: `dot({ at: complex.mul(z, w) })`.
 */
import { clamp, colors, defineObject, group, round, text, vec, type Range, type Vec2 } from '#engine';
import { axes } from './axes';
import { gridValues } from './grid';

/** The complex number `x + yi` as the point `[x, y]`. */
export type Complex = Vec2;

const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const conj = ([a, b]: Complex): Complex => [a, -b];
/** `z · z̄ = x² + y²`. */
const normSq = ([a, b]: Complex): number => a * a + b * b;

function inv(z: Complex): Complex {
	const n = normSq(z);
	if (n === 0) throw new Error('complex.inv(): 0 has no inverse. Keep z away from 0, e.g. constrain its handle with constraints.inRing.');
	return [z[0] / n, -z[1] / n];
}

/** `z^k` for an integer `k`, by the definition `z^k = z · z^(k−1)` and `z^k = (z⁻¹)^(−k)` for `k < 0`. */
function pow(z: Complex, k: number): Complex {
	if (!Number.isInteger(k)) throw new Error(`complex.pow(): the exponent must be an integer, got ${k}`);
	if (k < 0) return pow(inv(z), -k);
	let result: Complex = [1, 0];
	for (let i = 0; i < k; i++) result = mul(result, z);
	return result;
}

const MINUS = '−';
const num = (v: number) => (v < 0 ? MINUS : '') + String(Math.abs(v));

/** Standard form for labels: `[2, -1]` → `'2 − i'`, `[0, 3]` → `'3i'`, `[-0.5, 0]` → `'−0.5'`. */
function format(z: Complex, decimals = 2): string {
	// `+ 0` turns −0 into 0
	const x = round(z[0], decimals) + 0;
	const y = round(z[1], decimals) + 0;
	const imaginary = Math.abs(y) === 1 ? 'i' : `${Math.abs(y)}i`;
	if (y === 0) return num(x);
	if (x === 0) return (y < 0 ? MINUS : '') + imaginary;
	return `${num(x)} ${y < 0 ? MINUS : '+'} ${imaginary}`;
}

/** Arithmetic on complex numbers as points `[x, y]`. Throws on division by 0. */
export const complex = {
	add: vec.add,
	sub: vec.sub,
	mul,
	div: (z: Complex, w: Complex): Complex => mul(z, inv(w)),
	conj,
	inv,
	pow,
	normSq,
	/** Distance from 0 (the modulus `|z|`). */
	abs: vec.len,
	re: (z: Complex) => z[0],
	im: (z: Complex) => z[1],
	format
};

export interface ComplexPlaneParams {
	/** Extent of the real axis. Default `[-4, 4]`. */
	x?: Range;
	/** Extent of the imaginary axis. Default `[-3, 3]`. */
	y?: Range;
	/** Tick spacing on both axes. Default 1. */
	step?: number;
	/** Faint grid lines. Default true. */
	grid?: boolean;
	/** Tick labels: `1, 2` on the real axis, `i, 2i` on the imaginary axis. Default true. */
	numbers?: boolean;
	/** Decimal places for tick labels. */
	decimals?: number;
}

export const complexPlane = defineObject<ComplexPlaneParams>(
	{
		name: 'complexPlane',
		category: 'math',
		description:
			'The complex plane: real axis "Re" and imaginary axis "Im" with ticks labelled 1, 2, … and i, 2i, …. World coordinates are complex numbers (x + yi at [x, y]), so draw points and vectors directly. Use the `complex` helpers (`mul`, `div`, `conj`, `inv`, `pow`, `format`) for arithmetic.',
		usage: `complexPlane({ x: [-4, 4], y: [-3, 3] })
dot({ at: complex.mul(state.z, state.w) })
text({ text: \`zw = \${complex.format(complex.mul(state.z, state.w))}\`, at: [4.5, 2] })`,
		example: (complexPlane) => complexPlane({ x: [-3, 3], y: [-2, 2] })
	},
	({ x = [-4, 4], y = [-3, 3], step = 1, grid = true, numbers = true, decimals = 2, color = colors.muted }) => {
		const ox = clamp(0, x[0], x[1]);
		const oy = clamp(0, y[0], y[1]);
		const xs = gridValues(x, step).filter((v) => v !== ox && v < x[1]);
		const ys = gridValues(y, step).filter((v) => v !== oy && v < y[1]);
		return group(
			[
				axes({ x, y, step, grid, numbers: false, color }),
				numbers && xs.map((v) => text({ text: format([v, 0], decimals), at: [v, oy], offset: [0, -18], fontSize: 14 })),
				numbers && ys.map((v) => text({ text: format([0, v], decimals), at: [ox, v], offset: [-10, 0], fontSize: 14, anchor: 'end', fontFamily: 'serif', fontStyle: 'italic' })),
				text({ text: 'Re', at: [x[1], oy], offset: [-2, 18], anchor: 'end', fontFamily: 'serif' }),
				text({ text: 'Im', at: [ox, y[1]], offset: [14, -4], anchor: 'start', fontFamily: 'serif' })
			],
			{ color }
		);
	}
);
