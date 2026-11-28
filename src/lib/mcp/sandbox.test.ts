import { describe, expect, it } from 'vitest';
import { compileScene } from './compile';
import { validateInSandbox } from './sandbox';
import vectorAddition from '../../examples/vector-addition.scene.ts?raw';

const check = (code: string, opts?: Parameters<typeof validateInSandbox>[1]) => validateInSandbox(compileScene(code), opts);

const scene = (draw: string, extra = '') => `
import { circle, colors, defineScene, text } from '#engine';
export default defineScene({
	${extra}
	draw: (ctx) => {
		${draw}
	}
});
`;

describe('validateInSandbox', () => {
	it('accepts an example scene and summarises it', async () => {
		const result = await check(vectorAddition);
		expect(result.ok, JSON.stringify(result)).toBe(true);
		if (!result.ok) return;
		expect(result.problems).toEqual([]);
		expect(result.summary.handles.length).toBeGreaterThan(0);
		expect(result.summary.texts.length).toBeGreaterThan(0);
	});

	it('reports runtime errors with the line they happened on', async () => {
		const result = await check(scene('const r = undefinedThing * 2;\n\t\treturn circle({ radius: r });'));
		expect(result).toMatchObject({ ok: true });
		if (!result.ok) return;
		expect(result.problems.join('\n')).toMatch(/draw failed: .*undefinedThing.*\(line 6\)/);
	});

	it('reports a missing default export', async () => {
		const result = await check(`import { circle } from '#engine';\nexport const x = circle({ radius: 1 });`);
		expect(result).toEqual({ ok: false, error: expect.stringMatching(/export default defineScene/) });
	});

	it('rejects imports other than #engine and #library', async () => {
		const result = await check(`import fs from 'node:fs';\nexport default fs;`);
		expect(result).toEqual({ ok: false, error: expect.stringMatching(/only import from '#engine' and '#library', not 'node:fs'/) });
	});

	it('reports NaN in the output', async () => {
		const result = await check(scene('return circle({ radius: Number("x") });'));
		expect(result.ok && result.problems.join('\n')).toMatch(/NaN/);
	});

	it('reports handles bound to missing state keys', async () => {
		const result = await check(`
import { defineScene, handle } from '#engine';
export default defineScene({ state: { a: [0, 0] }, draw: () => [handle({ bind: 'a' }), handle({ bind: 'b', at: [1, 1] })] });`);
		expect(result.ok && result.problems.join('\n')).toMatch(/bind: 'b'/);
	});

	it('stops endless loops', async () => {
		const result = await check(scene('while (true) {}'), { timeoutMs: 300 });
		expect(result).toEqual({ ok: false, error: expect.stringMatching(/took longer than/) });
	});

	it('has no access to the host', async () => {
		const result = await check(
			scene(`
				const host = [typeof process, typeof fetch, typeof globalThis.constructor.constructor('return this')().process];
				return text({ at: [0, 0], text: host.every((t) => t === 'undefined') ? 'isolated' : 'leaked: ' + host });`)
		);
		expect(result.ok && result.summary.texts).toEqual(['isolated']);
	});
});

describe('compileScene', () => {
	it('explains syntax errors with a position', () => {
		expect(() => compileScene('export default defineScene({ draw: () => [ })')).toThrow(/syntax error: .*\(1:\d+\)/);
	});
});
