/**
 * The chat runs scene code in two interpreters: QuickJS on the server (to
 * check it) and Sval in the iframe (to show it). Every example scene must
 * pass the check and draw exactly what the natively imported scene draws.
 */
import { describe, expect, it } from 'vitest';
import { evaluateScene, renderSvg, type AnyScene } from '#engine';
import { compileScene } from '../compile';
import { importsOnlySceneModules } from '../module';
import { validateInSandbox } from '../sandbox';
import { runScene } from './run';

const sources = import.meta.glob<string>('/src/examples/**/*.scene.ts', { query: '?raw', import: 'default', eager: true });
const modules = import.meta.glob<{ default: AnyScene }>('/src/examples/**/*.scene.ts', { eager: true });

const times = (scene: AnyScene) => (scene.duration > 0 ? [0, 0.3, 0.7, 1].map((f) => f * scene.duration) : [0]);

describe('example scenes in the chat interpreters', () => {
	for (const [file, source] of Object.entries(sources).filter(([, s]) => importsOnlySceneModules(s))) {
		describe(file, () => {
			const js = compileScene(source);

			it('passes the sandbox check', async () => {
				const result = await validateInSandbox(js);
				expect(result).toMatchObject({ ok: true, problems: [] });
			});

			it('draws the same in Sval as natively', () => {
				const native = modules[file].default;
				const interpreted = runScene(js);
				for (const t of times(native)) {
					expect(renderSvg(evaluateScene(interpreted, { t })), `t=${t}`).toBe(renderSvg(evaluateScene(native, { t })));
				}
			});
		});
	}
});
