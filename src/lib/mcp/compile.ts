/**
 * Scene source (TypeScript, ES module) → CommonJS that `module.ts` can run.
 * Types are stripped, not checked. Line numbers are preserved, so runtime
 * errors point at the line Claude wrote.
 */
import { transform } from 'sucrase';

export function compileScene(code: string): string {
	try {
		return transform(code, { transforms: ['typescript', 'imports'], disableESTransforms: true, production: true }).code;
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		throw new Error(`syntax error: ${msg} (line:column in the code you sent).`);
	}
}
