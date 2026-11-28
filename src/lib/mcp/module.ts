/**
 * Scene modules from a chat: the code Claude sends to `show_scene`, compiled
 * to CommonJS by `compileScene`. Running one only needs a `require` for the
 * two modules scenes may import and an `exports` object to read `default`
 * from. Shared by both places that run it: the QuickJS sandbox on the server
 * (`sandbox-entry.ts`) and the interpreter in the chat iframe (`view/run.ts`).
 */
import * as engine from '#engine';
import type { AnyScene } from '#engine';
import * as library from '#library';

const modules: Record<string, unknown> = { '#engine': engine, '#library': library };

/** `require` for scene code. */
export function sceneRequire(name: string): unknown {
	const mod = modules[name];
	if (!mod) throw new Error(`scenes can only import from '#engine' and '#library', not '${name}'. Remove that import.`);
	return mod;
}

/** Whether `source` imports nothing but the modules above (scenes in the repository may import more). */
export const importsOnlySceneModules = (source: string): boolean =>
	[...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].every(([, m]) => m in modules);

const isScene = (x: unknown): x is AnyScene =>
	typeof x === 'object' && x !== null && 'definition' in x && 'viewport' in x;

/** The scene a module default-exports. */
export function sceneFromExports(exports: { default?: unknown }): AnyScene {
	if (!isScene(exports.default)) throw new Error('the code must `export default defineScene({...})`.');
	return exports.default;
}
