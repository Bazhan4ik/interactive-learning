/**
 * Entry of the bundle that runs INSIDE the QuickJS sandbox (`sandbox.ts`):
 * the engine, the library and `validateScene`. Built to
 * `generated/sandbox.js` by `npm run build:mcp`.
 */
import { checkScene, type SceneReport } from './check';
import { sceneFromExports, sceneRequire } from './module';

export type SandboxResult = ({ ok: true } & SceneReport) | { ok: false; error: string };

/** Lines `new Function` puts before the body (`function anonymous(require,exports\n) {\n`). */
const WRAPPER_LINES = 2;

/**
 * `message (line N)`, with N the line of the scene code the error was thrown
 * from. QuickJS names code compiled by `new Function` `<input>` in stacks; a
 * `SceneError` keeps the original error (and its stack) as `cause`.
 */
function describeError(e: unknown): string {
	if (!(e instanceof Error)) return String(e);
	const stack = (e.cause instanceof Error ? e.cause.stack : undefined) ?? e.stack ?? '';
	const frame = /<input>:(\d+)/.exec(stack);
	const line = frame ? Number(frame[1]) - WRAPPER_LINES : 0;
	return line > 0 ? `${e.message} (line ${line})` : e.message;
}

function validateScene(js: string): string {
	let result: SandboxResult;
	try {
		const exports: { default?: unknown } = {};
		new Function('require', 'exports', js)(sceneRequire, exports);
		result = { ok: true, ...checkScene(sceneFromExports(exports), describeError) };
	} catch (e) {
		result = { ok: false, error: describeError(e) };
	}
	return JSON.stringify(result);
}

(globalThis as { validateScene?: typeof validateScene }).validateScene = validateScene;
